import { indexFormulas } from '@genshin-optimizer/game-opt/engine'
import type {
  RawTagMapKeys,
  TagMapSubsetValues,
} from '@genshin-optimizer/pando/engine'
import {
  allBangbooKeys,
  allCharacterKeys,
  allWengineKeys,
  type BangbooKey,
  type CharacterKey,
  isBangbooKey,
  isDiscSetKey,
  isWengineKey,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { sheetLoader, teamSheetLoader } from '../sheetLoader'
import common from './common'
import { compileKeys } from './compile'
import disc from './disc'
import {
  isMember,
  type Sheet,
  type TagMapNodeEntries,
  type TagMapNodeEntry,
} from './util'

type Catalog = {
  keys: RawTagMapKeys
  values: TagMapSubsetValues<TagMapNodeEntry['value']>
}
let current: Catalog | undefined
// Match the generator's character / disc / W-Engine / Bangboo / common
// order, even
// when two different sheets contribute to the very same wildcard tag.
const engineStart = allCharacterKeys.length + 1
const bangbooStart = engineStart + allWengineKeys.length
const commonIndex = bangbooStart + allBangbooKeys.length
const pending = new Map<number, TagMapNodeEntries>([
  [allCharacterKeys.length, disc],
  [commonIndex, common],
])
const rank = new WeakMap<object, number>()

const characters = sheetLoader<CharacterKey, TagMapNodeEntries>(
  (key) => import(`./char/sheets/${key}.ts`),
  (key, sheet) => pending.set(allCharacterKeys.indexOf(key), sheet)
)
const engines = sheetLoader<WengineKey, TagMapNodeEntries>(
  (key) => import(`./wengine/sheets/${key}.ts`),
  (key, sheet) => pending.set(engineStart + allWengineKeys.indexOf(key), sheet)
)
const bangboos = sheetLoader<BangbooKey, TagMapNodeEntries>(
  (key) => import(`./bangboo/sheets/${key}.ts`),
  (key, sheet) => pending.set(bangbooStart + allBangbooKeys.indexOf(key), sheet)
)

export const loadFormulaSheets = teamSheetLoader(
  characters.request,
  engines.request,
  bangboos.request
)

/** Clear loaded runtime sheets between non-isolated test files while keeping the module cache warm. */
export function resetFormulaSheets() {
  characters.reset()
  engines.reset()
  bangboos.reset()
  current = undefined
  pending.clear()
  pending.set(allCharacterKeys.length, disc)
  pending.set(commonIndex, common)
}

/** The entries of the module a sheet is on, if it is loaded. Disc sets share
 * one, and so do the sheets that belong to no Agent or equipment. */
export function loadedSheetEntries(
  sheet: Sheet
): TagMapNodeEntries | undefined {
  if (isDiscSetKey(sheet)) return disc
  if (isMember(sheet)) return characters.sheets[sheet]
  if (isWengineKey(sheet)) return engines.sheets[sheet]
  if (isBangbooKey(sheet)) return bangboos.sheets[sheet]
  return common
}

// Published keys and values belong together and remain immutable for live calculators.
export function compiledSheets(): Catalog {
  if (current && !pending.size) return current
  const keys = compileKeys(current?.keys)
  const entries: TagMapNodeEntries = []
  for (const [index, sheet] of [...pending].sort(([a], [b]) => a - b)) {
    for (const entry of sheet) {
      rank.set(entry, index)
      entries.push(entry)
    }
  }
  const values = indexFormulas(
    keys,
    entries,
    current?.values,
    (a, b) => rank.get(a)! - rank.get(b)!
  )
  pending.clear()
  return (current = { keys, values })
}
