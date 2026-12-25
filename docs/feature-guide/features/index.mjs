import { overview, start } from './start.mjs'
import knowledge from './knowledge.mjs'
import masters from './masters.mjs'
import current from './current.mjs'
import system from './system.mjs'
import issues from './issues.mjs'
import design from './design.mjs'
import delivery from './delivery.mjs'
import settings from './settings.mjs'

/** 左のメニューと同じ順番。01 はコンセプト動画（concept/）に使う。 */
export const features = [
  overview, start, ...knowledge, ...masters, ...current, ...system, ...issues, ...design, ...delivery, ...settings,
].map((feature, index) => ({ ...feature, no: index + 2 }))
