import { overview, start } from './start.mjs'
import knowledge from './knowledge.mjs'
import masters from './masters.mjs'
import current from './current.mjs'
import system from './system.mjs'
import issues from './issues.mjs'
import design from './design.mjs'
import delivery from './delivery.mjs'
import settings from './settings.mjs'
import { details } from './detail/index.mjs'

/**
 * 左のメニューと同じ順番。01 はコンセプト動画（concept/）に使う。
 * スライドの内容に、動画の台本（detail/）を足す。動画は1機能1本。
 * purpose はスライドと一覧の説明、about は動画の題字に出す説明。
 */
export const features = [
  overview, start, ...knowledge, ...masters, ...current, ...system, ...issues, ...design, ...delivery, ...settings,
].map((feature, index) => ({ ...feature, ...details[feature.id], purpose: feature.purpose, about: details[feature.id]?.purpose, no: index + 2 }))
