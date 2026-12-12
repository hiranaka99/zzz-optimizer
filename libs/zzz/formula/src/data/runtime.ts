import {
  allCharacterKeys,
  allWengineKeys,
  type CharacterKey,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { sheetLoader } from '../sheetLoader'
import common from './common'
import { compileData } from './compile'
import disc from './disc'
import type { TagMapNodeEntries } from './util'

let current: ReturnType<typeof compileData> | undefined
function invalidate() {
  current = undefined
}
const characters = sheetLoader<CharacterKey, TagMapNodeEntries>(
  (key) => import(`./char/sheets/${key}.ts`),
  invalidate
)
const engines = sheetLoader<WengineKey, TagMapNodeEntries>(
  (key) => import(`./wengine/sheets/${key}.ts`),
  invalidate
)

export function loadFormulaSheets(
  chars: readonly CharacterKey[],
  wengines: readonly WengineKey[]
) {
  const pending = [
    ...chars.map(characters.request),
    ...wengines.map(engines.request),
  ].filter(Boolean)
  return pending.length ? Promise.all(pending) : undefined
}

// Always follow generator order, regardless of network completion order.
// Published keys and values belong together and remain immutable for live calculators.
export function compiledSheets() {
  return (current ??= compileData([
    ...allCharacterKeys.flatMap((key) => characters.sheets[key] ?? []),
    ...disc,
    ...allWengineKeys.flatMap((key) => engines.sheets[key] ?? []),
    ...common,
  ]))
}
