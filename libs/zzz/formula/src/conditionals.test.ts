import { extractCondMetadata } from '@genshin-optimizer/game-opt/formula'
import {
  allBangbooKeys,
  allCharacterKeys,
  allDiscSetKeys,
  allWengineKeys,
} from '@genshin-optimizer/zzz/consts'
import { getConditional } from '@genshin-optimizer/zzz/formula/validation'
import { describe, expect, it } from 'vitest'
import { data } from './data'
import { commonSheets } from './data/util'
import { conditionals } from './meta'

describe('saved team conditionals', () => {
  it('matches the source metadata for every sheet, including empty sheets', () => {
    const sheets = [
      ...allCharacterKeys,
      ...allDiscSetKeys,
      ...allWengineKeys,
      ...allBangbooKeys,
      ...commonSheets,
    ]
    const source = extractCondMetadata(data, ({ sheet, q }) => ({
      sheet: sheet!,
      name: q!,
    }))
    for (const sheet of sheets) source[sheet] ??= {}
    expect(conditionals).toEqual(source)
    for (const sheet of sheets) {
      for (const [name, metadata] of Object.entries(source[sheet])) {
        expect(getConditional(sheet, name)).toEqual(metadata)
      }
    }
  })
})
