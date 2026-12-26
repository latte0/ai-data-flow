import { readdirSync } from 'node:fs'

/**
 * くわしい版の動画の台本。1機能が1ファイルで、ファイル名が機能の id。
 * 章に分けて、概要・使う場面・画面の読み方・手順・例・つまずきやすい所まで話す。
 */
export const details = {}
for (const file of readdirSync(new URL('.', import.meta.url)).filter((name) => name.endsWith('.mjs') && name !== 'index.mjs')) {
  // 1つの台本の書き間違いで、ほかの動画まで作れなくならないようにする
  try {
    details[file.slice(0, -4)] = (await import(`./${file}`)).default
  } catch (error) {
    console.error(`台本を読めません: features/detail/${file} ${error.message}`)
  }
}
