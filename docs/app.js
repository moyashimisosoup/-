"use strict";

const FIELDS = ["ID", "カテゴリ", "サブカテゴリ", "本文_日本語", "原文", "話者_作者", "作品_書籍", "出典種別", "年代表記", "年代種別", "出典確度", "年代確度", "地域_言語", "タグ", "注記", "参照URL", "重複チェック", "かんたん解説"];
const MESSAGE_STARTS = ["今日ここまで来たあなたへ。", "心が揺れる日にも。", "答えを急がなくてよい日に。", "大切な人を思うあなたへ。", "ひと息つきたいあなたへ。", "距離の取り方に迷う日に。"];
const MESSAGE_ENDS = ["今すぐ結論を出さなくても大丈夫。", "小さな本音から大切にしてみよう。", "今日できる小さな一歩で十分。", "あなたの感じ方にも理由がある。", "心が落ち着いてから話しても遅くない。", "この言葉を、今日のお守りにしてみよう。"];
const RECENT_KEY = "relationship-words-recent-v1";
const state = { records: [], current: null };
const $ = (id) => document.getElementById(id);
const KEYWORDS = {
  "夫婦":["夫婦","結婚","家族","家事分担","育児"], "結婚":["結婚","夫婦","家族","家事分担"],
  "恋愛":["恋愛","愛","恋歌","情熱","親密性"], "愛":["愛","恋愛","親密性","ケア"], "好き":["恋愛","愛","恋歌"],
  "信頼":["信頼","誠実","行動","修復"], "不信":["信頼","修復","安全"], "浮気":["信頼","葛藤","修復","境界"],
  "嫉妬":["嫉妬","不安","愛着","葛藤"], "喧嘩":["葛藤","対話","修復","怒り"], "けんか":["葛藤","対話","修復","怒り"],
  "怒り":["怒り","葛藤","情動調整","休憩"], "話し合い":["対話","傾聴","確認","理解"], "会話":["対話","傾聴","確認","理解"],
  "伝え方":["対話","Iメッセージ","自己開示","観察"], "聞く":["傾聴","応答性","理解","共感"], "感謝":["感謝","日常","満足"],
  "謝罪":["謝罪","責任","修復","許し"], "許す":["許し","修復","信頼","安全"], "別れ":["別れ","喪失","安全","尊厳"],
  "離婚":["別れ","結婚","安全","相談"], "距離":["境界","自律性","安全","親密性"], "束縛":["境界","自由","尊重","安全"],
  "依存":["愛着","自律性","境界","支援"], "不安":["不安","愛着","安全","応答性"], "孤独":["孤独","応答性","親密性","理解"],
  "価値観":["価値観","対話","多様性","理解"], "性格":["個人差","帰属","理解","関係"], "家事":["家事","公平性","分担","ケア"],
  "育児":["育児","家族","支援","役割"], "同意":["同意","安全","尊重","境界"], "暴力":["暴力","安全","相談","尊厳"],
  "怖い":["安全","暴力","相談","境界"], "疲れ":["休息","睡眠","ストレス","ケア"], "ストレス":["ストレス","共同課題","支援","休息"],
  "仲直り":["修復","謝罪","許し","葛藤"], "相性":["多様性","理解","親密性","違い"], "幸せ":["幸福","満足","感謝","愛"],
  "源氏物語":["源氏物語","愛憎","嫉妬","恋愛"], "蜻蛉日記":["蜻蛉日記","夫婦","嘆き","孤独"],
  "和泉式部日記":["和泉式部日記","恋愛","逢う","待つ"], "竹取物語":["竹取物語","求婚","拒絶","別れ"]
};

function message() { return `${pick(MESSAGE_STARTS)}\n${pick(MESSAGE_ENDS)}`; }
function pick(items) { return items[Math.floor(Math.random() * items.length)]; }
function recentIds() { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); } catch { return []; } }
function remember(id) { localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...recentIds().filter((old) => old !== id)].slice(0, 24))); }
function textOf(record) { return FIELDS.map((field) => record[field] || "").join(" ").toLocaleLowerCase("ja"); }

function baseRecords() {
  const query = $("query").value.trim().toLocaleLowerCase("ja");
  const category = $("category").value;
  const theme = $("theme").value;
  return state.records.filter((record) => {
    const matchesCategory = !category || record["カテゴリ"] === category;
    const matchesTheme = !theme || (record["タグ"] || "").split(";").includes(theme);
    return matchesCategory && matchesTheme;
  });
}

function relatedRecords() {
  const query = $("query").value.trim();
  const records = baseRecords();
  if (!query) return { records, related: false };
  const terms = [...new Set(Object.entries(KEYWORDS).flatMap(([trigger, values]) => query.toLocaleLowerCase("ja").includes(trigger.toLocaleLowerCase("ja")) ? values : []))];
  if (!terms.length) {
    const direct = records.filter((record) => textOf(record).includes(query.toLocaleLowerCase("ja")));
    return { records: direct.length ? direct : records, related: Boolean(direct.length) };
  }
  const ranked = records.map((record) => {
    const tag = (record["タグ"] || "").toLocaleLowerCase("ja");
    const body = ((record["本文_日本語"] || "") + " " + (record["原文"] || "")).toLocaleLowerCase("ja");
    const source = ((record["話者_作者"] || "") + " " + (record["作品_書籍"] || "") + " " + (record["カテゴリ"] || "") + " " + (record["サブカテゴリ"] || "")).toLocaleLowerCase("ja");
    const note = (record["注記"] || "").toLocaleLowerCase("ja");
    let score = 0;
    const hits = [];
    terms.forEach((term) => {
      const key = term.toLocaleLowerCase("ja");
      const points = (tag.includes(key) ? 12 : 0) + (body.includes(key) ? 7 : 0) + (source.includes(key) ? 15 : 0) + (note.includes(key) ? 2 : 0);
      if (points) { score += points; hits.push(term); }
    });
    score += Math.min(15, Math.max(0, new Set(hits).size - 1) * 5);
    return { record, score };
  }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score);
  return ranked.length ? { records: ranked.slice(0, 12).map((item) => ({ ...item.record, _score: item.score })), related: true } : { records, related: false };
}

function chooseNext() {
  const result = relatedRecords();
  const candidates = result.records;
  if (!candidates.length) {
    $("message").textContent = "条件に合う言葉が見つかりません。検索語や絞り込みを変えてみてください。";
    return;
  }
  const recent = new Set(recentIds());
  const fresh = candidates.filter((record) => !recent.has(record.ID));
  const pool = fresh.length ? fresh : candidates;
  const strongest = result.related ? pool.slice(0, 3) : pool;
  const weights = strongest.map((record) => record._score || 1);
  const total = weights.reduce((sum, value) => sum + value, 0);
  let cursor = Math.random() * total;
  state.current = strongest[weights.findIndex((weight) => (cursor -= weight) <= 0)] || pick(strongest);
  remember(state.current.ID);
  render();
}

function render() {
  const record = state.current;
  if (!record) return;
  const isJapaneseClassical = (record["カテゴリ"] || "").startsWith("日本古典・");
  const quote = $("quote");
  const translation = $("translation");
  quote.textContent = isJapaneseClassical ? (record["原文"] || record["本文_日本語"]) : record["本文_日本語"];
  quote.classList.toggle("original-text", isJapaneseClassical);
  translation.hidden = !isJapaneseClassical;
  translation.textContent = isJapaneseClassical ? `現代語訳：${record["本文_日本語"]}` : "";
  const explanation = record["かんたん解説"].trim();
  $("explanation").hidden = !explanation;
  $("explanation").textContent = explanation;
  $("source").textContent = [record["話者_作者"], record["作品_書籍"]].filter((value) => value && value !== "未詳").join("／") || "出典未詳（口承・俗説を含む）";
  $("message").textContent = message();
}

function fillFilters() {
  const categories = [...new Set(state.records.map((record) => record["カテゴリ"]))].sort();
  const themes = [...new Set(state.records.flatMap((record) => (record["タグ"] || "").split(";").filter(Boolean)))].sort();
  for (const [id, items] of [["category", categories], ["theme", themes]]) {
    const select = $(id);
    items.forEach((item) => select.add(new Option(item, item)));
  }
}

function showDetails() {
  if (!state.current) return;
  const list = $("details-list");
  list.replaceChildren();
  FIELDS.forEach((field) => {
    const term = document.createElement("dt"); term.textContent = field;
    const definition = document.createElement("dd"); definition.textContent = state.current[field] || "—";
    list.append(term, definition);
  });
  $("details-dialog").showModal();
}

async function copyCurrent() {
  if (!state.current) return;
  const record = state.current;
  const content = [record["本文_日本語"], record["かんたん解説"], record["話者_作者"], record["作品_書籍"]].filter(Boolean).join("\n");
  try {
    await navigator.clipboard.writeText(content);
    $("copy-button").textContent = "コピーしました";
  } catch {
    $("copy-button").textContent = "コピーできませんでした";
  }
  setTimeout(() => { $("copy-button").textContent = "コピー"; }, 1800);
}

async function init() {
  try {
    const payload = await fetch("words.json", { cache: "no-store" }).then((response) => {
      if (!response.ok) throw new Error("words.json を読み込めません");
      return response.json();
    });
    state.records = payload.records;
    if (state.records.length !== 731) throw new Error("データ件数が正しくありません");
    fillFilters();
    ["query", "category", "theme"].forEach((id) => $(id).addEventListener(id === "query" ? "input" : "change", chooseNext));
    $("debug-toggle").addEventListener("change", (event) => {
      $("filters").hidden = !event.target.checked;
    });
    $("next-button").addEventListener("click", chooseNext);
    $("details-button").addEventListener("click", showDetails);
    $("copy-button").addEventListener("click", copyCurrent);
    $("close-dialog").addEventListener("click", () => $("details-dialog").close());
    chooseNext();
  } catch (error) {
    $("quote").textContent = "言葉を読み込めませんでした。";
    $("message").textContent = error.message;
  }
}

document.addEventListener("DOMContentLoaded", init);
