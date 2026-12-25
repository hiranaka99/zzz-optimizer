import {
  compileTagMapValues,
  setDebugMode,
} from '@genshin-optimizer/pando/engine'
import bangboo from './bangboo'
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
  ...bangboo,
  ...common,
]
export const { keys, values } = compileData(data)

let debugEnabled = false
/** Recompile `values` with debug tags once per worker for DebugCalculator tests. */
export function enableDebugValues() {
  if (debugEnabled) return
  debugEnabled = true
  setDebugMode(true)
  Object.assign(values, compileTagMapValues(keys, data))
}
