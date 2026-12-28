import bangboo from './bangboo'
import charData from './char'
import common from './common'
import disc from './disc'
import type { TagMapNodeEntries } from './util'
import wengine from './wengine'

export const data: TagMapNodeEntries = [
  ...charData,
  ...disc,
  ...wengine,
  ...bangboo,
  ...common,
]
