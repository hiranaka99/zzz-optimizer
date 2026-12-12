import { usedNames, usedQ } from '@genshin-optimizer/game-opt/engine'
import {
  compileTagMapKeys,
  compileTagMapValues,
} from '@genshin-optimizer/pando/engine'
import { fixedTags, queryTypes, type TagMapNodeEntries } from './util'

export function compileData(data: TagMapNodeEntries) {
  const keys = compileTagMapKeys([
    { category: 'qt', values: queryTypes },
    { category: 'q', values: usedQ },
    undefined,
    ...Object.entries(fixedTags).map(([k, v]) => ({
      category: k,
      values: new Set(v),
    })),
    { category: 'name', values: usedNames },
  ])
  const values = compileTagMapValues(keys, data)

  return { keys, values }
}
