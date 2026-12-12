import charData from './char'
import common from './common'
import { compileData } from './compile'
import disc from './disc'
import type { TagMapNodeEntries } from './util'
import wengine from './wengine'

export const data: TagMapNodeEntries = [
  ...charData,
  ...disc,
  ...wengine,
  ...common,
]
export const { keys, values } = compileData(data)
