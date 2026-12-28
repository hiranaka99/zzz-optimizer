import { usedNames, usedQ } from '@genshin-optimizer/game-opt/engine'
import {
  compileTagMapKeys,
  type RawTagMapKeys,
} from '@genshin-optimizer/pando/engine'
import { fixedTags, queryTypes } from './util'

// The two registries grow in insertion order as lazy sheets are imported.
// Reserving their masks keeps previously published IDs and paths valid.
const categories = [
  { category: 'qt', values: queryTypes },
  { category: 'q', values: usedQ, bits: 16 },
  undefined,
  ...Object.entries(fixedTags).map(([k, v]) => ({
    category: k,
    values: new Set(v),
  })),
  { category: 'name', values: usedNames, bits: 16 },
]

export function compileKeys(previous?: RawTagMapKeys) {
  return compileTagMapKeys(categories, previous)
}
