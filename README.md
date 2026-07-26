# 今日のことば（GitHub Pages版）

## 公開用フォルダ

GitHub Pagesの公開元は `docs/` を使用します。ここには `index.html`、`style.css`、`app.js`、`words.json`、Webフォントを置きます。外部ライブラリ・APIキー・サーバー・データベースは使用しません。

## データ更新

Excelマスターはプロジェクト上位の `outputs/夫婦関係_恋愛_名言格言_基礎データ_増補版.xlsx` です。削除・要約・手編集はしません。

データを更新した場合は、次のPythonスクリプトだけで `public/words.json` を再生成します。

```powershell
python export_words_json.py
```

スクリプトは731件、RQ0001〜RQ0731、18列、必須シート、必須項目、ID一意性、重複検証、Excel→JSONの全文字列一致を検査し、結果を `conversion.log` に出力します。`words.json` の手編集はしません。

## GitHub Pages公開（画面操作の手順）

1. GitHubへサインインし、右上の **＋ → New repository** を選びます。
2. リポジトリ名を入力し、公開する場合は **Public** を選んで **Create repository** を押します。
3. このリポジトリでは、公開対象のファイルはすでに `docs/` に配置済みです。Excelマスターを公開ページに置かないため、`master/`、`export_words_json.py`、`conversion.log` はリポジトリには残し、公開用の `docs/` には入れません。
4. GitHubの **Settings → Pages** を開きます。**Build and deployment** の **Source** で **Deploy from a branch** を選びます。
5. **Branch** を `main`、フォルダを `/docs` にして **Save** を押します。
6. 数分後に表示されるURLを開きます。最初に「今日のことば」が表示され、「次の言葉」、検索、詳細、コピーが動けば公開完了です。

公開後にデータを更新するときは、Excelマスターを更新してから `python export_words_json.py` を実行します。新しい `docs/words.json` が生成されます。`words.json` は直接編集しません。

## フォントとライセンス

`public/assets/fonts/` に GenJyuuGothicX-Bold.ttf と GenJyuuGothicX-Light.ttf を同梱し、CSSの `@font-face` で読み込みます。現行アプリの最終指定（表示文字はX Bold）をWeb版でも再現します。フォントが取得できない場合のみ、CSS指定の日本語フォールバックフォントへ切り替わります。

同梱元の `SIL_Open_Font_License_1.1.txt` を `public/assets/fonts/` に保存します。SIL Open Font License 1.1 の条件に従う限り、Webフォントとしての配布・埋め込みを含む利用が可能です。公開時もライセンス文書を同じフォルダに保持してください。
