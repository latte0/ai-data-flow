import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const OUT = join(ROOT, 'out') // 生成物はすべてここ（git 管理外）
export const WORK = join(OUT, 'work')
export const APP = process.env.GUIDE_APP_URL ?? 'http://localhost:3007'
export const API = process.env.GUIDE_API_URL ?? 'http://localhost:5021'
/** 画面をビルドしたときのAPIの場所。API と違うときは、画面からの通信を API へ送り直す（1つの画面で、別々のデータを並べて撮れる）。 */
export const APP_API = process.env.GUIDE_APP_API_URL ?? API

for (const dir of ['slides', 'videos', 'subtitles', 'work/audio', 'work/raw', 'work/shots']) {
  mkdirSync(join(OUT, dir), { recursive: true })
}

/** 出力するファイル名。番号順に並び、名前だけで中身が分かるようにする。 */
export const fileName = (feature) => `${String(feature.no).padStart(2, '0')}_${feature.name.replace(/[/\\:]/g, '・')}`

/** puppeteer はこのリポジトリの依存に無いので、場所を GUIDE_PUPPETEER で渡す。 */
export function loadPuppeteer() {
  const from = process.env.GUIDE_PUPPETEER
  if (!from) throw new Error('GUIDE_PUPPETEER に puppeteer のフォルダを指定してください')
  return createRequire(import.meta.url)(from)
}

export const CHROME =
  process.env.GUIDE_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** 音声だけの読み替え（字幕は元の表記のまま）。長い語から順に置き換える。 */
const READINGS = {
  'ASIS⇔TOBE': 'アズイズとトゥービー',
  ASIS: 'アズイズ',
  TOBE: 'トゥービー',
  'INPUT/OUTPUT': 'インプット・アウトプット',
  INPUT: 'インプット',
  OUTPUT: 'アウトプット',
  RACI: 'レイシー',
  CRUOA: 'クルオア',
  CRUD: 'クラッド',
  GAP: 'ギャップ',
  WBS: 'ダブリュー・ビー・エス',
  DFD: 'ディーエフディー',
  ER図: 'イーアール図',
  KPI: 'ケーピーアイ',
  MCP: 'エムシーピー',
  SMART: 'スマート',
  PNG: 'ピング',
  GitHub: 'ギットハブ',
  Figma: 'フィグマ',
  Mermaid: 'マーメイド',
  Claude: 'クロード',
  'Brain Pro': 'ブレインプロ',
  IPLoT: 'アイプロット',
  ITプロジェクト: 'アイティープロジェクト',
  日本のDX: '日本のディーエックス',
  また一から: 'またいちから',
  RAG: 'ラグ',
  会議帯: 'かいぎたい',
  実会議: 'じつかいぎ',
  置換: 'おきかえ', // 音で読むと別の言葉に聞こえる
  '「他」': '「ほか」',
  FAX: 'ファックス',
  PDF: 'ピーディーエフ',
  ZIP: 'ジップ',
  ERP: 'イーアールピー',
  DX: 'ディーエックス',
  Word: 'ワード',
  Slack: 'スラック',
  LINE: 'ライン',
  'Google Drive': 'グーグルドライブ',
  Google: 'グーグル',
  Whyツリー: 'ホワイツリー',
  Howツリー: 'ハウツリー',
  Excel: 'エクセル',
  Backlog: 'バックログ',
  Jira: 'ジラ',
  URL: 'ユーアールエル',
  AI: 'エーアイ',
  DB: 'データベース',
}

export function toSpeech(text) {
  return Object.keys(READINGS)
    .sort((a, b) => b.length - a.length)
    .reduce((result, word) => result.split(word).join(READINGS[word]), text)
}

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
