# 操作ガイドの作り方

Brain Pro の操作スライド・操作動画・コンセプト動画・パンフレットを、画面から作り直すための道具です。
画面を直したら、もう一度実行すれば新しい画面で作れます。できたものは `out/` に入ります（git には入れません）。アプリに載せるときは、下の `lib/publish.mjs` を使います。

| できるもの | 場所 |
|---|---|
| 機能ごとのスライド（目的と手順を1枚に。2560×1440） | `out/slides/` |
| 機能ごとの操作動画（ナレーションと字幕つき。1920×1080） | `out/videos/` |
| コンセプト動画 | `out/videos/01_コンセプト.mp4` |
| 字幕（VTT） | `out/subtitles/` |
| 配布用パンフレット（A4・8ページ） | `out/pamphlet/` |
| 一覧ページ | `out/index.html` |
| スライドをまとめたPDF | `out/BrainPro_操作スライド.pdf` |

## 準備

- 手元で動くバックエンドとフロントエンド。**本番には向けないでください**（撮影中にデータを書き換えます）。
- 見本データ。`backend` の `npm run seed:demo` → `node demo-data.mjs` → `demo-rows.sql` の順に入れます。
- 環境変数

| 名前 | 内容 |
|---|---|
| `GUIDE_EMAIL` / `GUIDE_PASSWORD` | 見本データの利用者 |
| `ELEVENLABS_API_KEY` | ナレーション（`record` と `concept/voice.mjs` だけで使う） |
| `GUIDE_PROJECT` | 案件の名前（省くと「発注業務DX」） |

ほかの指定（アプリとAPIの場所、puppeteer の場所など）は `lib/common.mjs` にあります。
puppeteer・ffmpeg・Python（numpy、scipy、Pillow）を使います。

## 使い方

```bash
node guide.mjs check  [id…]     # 台本どおりに動くか確かめる（音声は作らない）
node guide.mjs pace   [id…]     # 録画と同じ速さで通し、声より長くかかる操作を探す（音声は作らない）
node guide.mjs slides [id…]     # スライドを作る
node guide.mjs count  [id…]     # ナレーションの文字数を数える（ElevenLabs の使用量の目安）
node guide.mjs record [id…]     # 操作動画を作る

node lib/clean-shots.mjs        # 下の3つで使う画面を撮る
node lib/wide-slides.mjs        # 01_コンセプト と 02_全体の流れ のスライド
node pamphlet/build.mjs         # パンフレット
node lib/catalog.mjs            # 一覧ページ（out/index.html）とスライドをまとめたPDF

node concept/voice.mjs          # コンセプト動画のナレーションと場面の時刻
node concept/render.mjs         # コンセプト動画の絵（1コマずつ撮る）
python3 concept/mix.py          # 音楽を作り、声と合わせて書き出す
```

アプリの「ガイド」と各画面の「マニュアルを見る」に載せるとき:

```bash
cd ../../backend
vercel env run -e production -- node ../docs/feature-guide/lib/publish.mjs
```

動画は Vercel Blob（`guide/videos/`。URL を知っていれば誰でも見られます）へ送り、git には入れません。
スライドと PDF は `frontend/public/guide/`、一覧は `frontend/src/components/manual/guide-media.json` に書き出します。この2つは git に入れて、画面をデプロイすると反映されます。

録画は案件のデータを書き換えます。撮り直す前に、見本データを入れ直してください。
同じ文のナレーションは `out/work/audio` に残り、作り直しません。

## 直すとき

- スライドの説明・手順: `features/*.mjs`（1機能が1項目。`steps` がスライド）
- 動画の台本: `features/detail/<機能の id>.mjs`（1機能1ファイル。`chapters` に章を並べる）。置くだけで読み込まれます。
  その動画だけで使う見本データは、台本の `prepare` で足します。声は章ごとに作って残すので、直した章だけ作り直します。
  動画の説明欄に貼る目次は `out/subtitles/*.chapters.txt` にできます
- 台本で使える見せ方（`lib/stage.mjs`）: `look` は拡大、`board` は要点の一覧、`trace` はカーソルで順にたどる、`ring` は枠で囲む
- 見た目: スライドは `lib/slide.mjs`、動画の字幕と題字は `lib/studio.html`
- コンセプト動画: 文章は `concept/script.json`、絵は `concept/scene.html`・`scene.css`・`scene.js`
  （締めの日本の形は `python3 concept/japan.py` で作った `japan.js`）
- ナレーションの間: 文と文の間は `lib/video.mjs` の `GAP`、文の途中で止まる長さは `lib/tts.mjs` の `PAUSE`・`BREATH`
- パンフレット: 文章は `pamphlet/build.mjs`、見た目は `pamphlet/booklet.css`

音楽は `concept/mix.py` の中で合成していて、外部の音源は使っていません。
