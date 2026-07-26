"""ExcelマスターからGitHub Pages用words.jsonを生成・検証する。

words.jsonは派生データであり、手編集しない。必ずこのスクリプトで再生成する。
"""
from __future__ import annotations

import hashlib
import json
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

from openpyxl import load_workbook

WEB_ROOT = Path(__file__).resolve().parent
PROJECT_ROOT = WEB_ROOT.parents[0]
MASTER_FILENAME = "夫婦関係_恋愛_名言格言_基礎データ_増補版.xlsx"
MASTER_XLSX = WEB_ROOT / "master" / MASTER_FILENAME
if not MASTER_XLSX.exists():
    MASTER_XLSX = PROJECT_ROOT / "outputs" / MASTER_FILENAME
PUBLIC_DIR = WEB_ROOT / "public"
if not PUBLIC_DIR.exists():
    PUBLIC_DIR = WEB_ROOT / "docs"
OUTPUT_JSON = PUBLIC_DIR / "words.json"
LOG_PATH = Path(__file__).resolve().parent / "conversion.log"

COLUMNS = [
    "ID", "カテゴリ", "サブカテゴリ", "本文_日本語", "原文", "話者_作者", "作品_書籍",
    "出典種別", "年代表記", "年代種別", "出典確度", "年代確度", "地域_言語", "タグ",
    "注記", "参照URL", "重複チェック", "かんたん解説",
]
REQUIRED_SHEETS = ["基礎データ", "使い方・定義", "入力規則"]
NONEMPTY_COLUMNS = ["本文_日本語", "原文", "参照URL", "タグ", "注記"]
EXPECTED_IDS = [f"RQ{i:04d}" for i in range(1, 732)]


def text(value: object | None) -> str:
    return "" if value is None else str(value)


def fail(message: str) -> None:
    raise ValueError(message)


def main() -> None:
    if not MASTER_XLSX.exists():
        fail(f"Excelマスターが見つかりません: {MASTER_XLSX}")

    # data_only=TrueによりExcel数式そのものをWebへ露出させず、表示値を読む。
    # 重複チェックの式は下でPythonの検証として再実装する。
    workbook = load_workbook(MASTER_XLSX, read_only=True, data_only=True)
    missing_sheets = [name for name in REQUIRED_SHEETS if name not in workbook.sheetnames]
    if missing_sheets:
        fail(f"必須シートが欠落: {', '.join(missing_sheets)}")

    sheet = workbook["基礎データ"]
    rows = list(sheet.iter_rows(values_only=True))
    if not rows:
        fail("基礎データシートが空です")
    headers = [text(value) for value in rows[0]]
    if headers != COLUMNS:
        fail(f"18列の見出しが一致しません: {headers}")

    records = [dict(zip(COLUMNS, [text(value) for value in row])) for row in rows[1:] if text(row[0])]
    if len(records) != 731:
        fail(f"データ件数が731件ではありません: {len(records)}")

    ids = [record["ID"] for record in records]
    if len(set(ids)) != len(ids):
        fail("IDが一意ではありません")
    if ids != EXPECTED_IDS:
        missing = sorted(set(EXPECTED_IDS) - set(ids))
        unexpected = sorted(set(ids) - set(EXPECTED_IDS))
        fail(f"ID連番が不正です。欠落={missing} 予期しないID={unexpected}")

    # 原本を変更せず、必須項目の空欄を検出・記録する。
    # 現在のマスターに既存の空欄がある場合も、JSONへの移行自体は止めない。
    # これにより、空欄を推測で補完したり、レコードを削除したりしない。
    source_gaps = {
        column: [record["ID"] for record in records if not record[column].strip()]
        for column in NONEMPTY_COLUMNS
    }
    source_gaps = {column: ids for column, ids in source_gaps.items() if ids}

    # ExcelのCOUNTIFによる「本文_日本語」重複判定をPythonで再実装する。
    duplicate_counts = Counter(record["本文_日本語"] for record in records)
    mismatch_ids = []
    for record in records:
        expected = "要確認:本文重複" if duplicate_counts[record["本文_日本語"]] > 1 else "OK"
        if record["重複チェック"] != expected:
            mismatch_ids.append(record["ID"])
    if mismatch_ids:
        fail(f"重複チェック列が再実装した検証結果と一致しません: {', '.join(mismatch_ids[:10])}")

    payload = {
        "schemaVersion": 1,
        "source": {
            "file": MASTER_XLSX.name,
            "sheet": "基礎データ",
            "recordCount": len(records),
            "columns": COLUMNS,
            "sha256": hashlib.sha256(MASTER_XLSX.read_bytes()).hexdigest(),
        },
        "records": records,
    }

    # JSONへの変換後に文字列を全セル分突合する。JSONは手編集しない。
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_JSON.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    generated = json.loads(OUTPUT_JSON.read_text(encoding="utf-8"))
    if generated["source"]["columns"] != COLUMNS or generated["records"] != records:
        fail("変換前後の文字列が一致しません")

    summary = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "master": str(MASTER_XLSX),
        "output": str(OUTPUT_JSON),
        "recordCount": len(records),
        "idRange": f"{ids[0]}-{ids[-1]}",
        "uniqueIds": len(set(ids)),
        "columns": len(COLUMNS),
        "requiredNonemptyColumns": NONEMPTY_COLUMNS,
        "duplicateCheck": "passed",
        "roundTripStringEquality": "passed",
        "sourceGaps": source_gaps,
        "result": "PASS" if not source_gaps else "PASS_WITH_PREEXISTING_SOURCE_GAPS",
    }
    line = json.dumps(summary, ensure_ascii=False)
    LOG_PATH.write_text(line + "\n", encoding="utf-8")
    print(line)


if __name__ == "__main__":
    main()
