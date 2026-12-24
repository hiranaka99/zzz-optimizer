import { levenshteinDistance } from '@genshin-optimizer/common/util'
import { allDiscSetKeys } from '@genshin-optimizer/zzz/consts'
import discNames from '../../../dm-localization/assets/locales/en/discNames_gen.json'
import { maxSetNameErrors, parseSet, parseSetSlot } from './parse'

describe('disc title', () => {
  it('keeps the slot but gives no set for a name the app does not know', () => {
    expect(parseSetSlot(['Gilded Lantern Waltz [4]'])).toEqual({
      setKey: undefined,
      slotKey: '4',
    })
  })

  it.each([
    ['Branch 8 Blade 5ong [1]', 'BranchBladeSong', '1'],
    ['King 0f the Summlt [6]', 'KingOfTheSummit', '6'],
    ['Nctes From tne Chained [2]', 'NotesFromTheChained', '2'],
    ['Prot0 Purk [3]', 'ProtoPunk', '3'],
  ])('reads %s as %s', (title, setKey, slotKey) => {
    expect(parseSetSlot([title])).toEqual({ setKey, slotKey })
  })
})

describe('set effect', () => {
  it('gives no set for a name the app does not know', () => {
    expect(parseSet(['Gilded Lantern Waltz', '2-Piece Set:'])).toBeUndefined()
  })

  it('finds a known name with reading errors among other lines', () => {
    expect(
      parseSet(['Ser Effecl', 'Branch 8 Blade 5ong', '2-Piece Set:'])
    ).toBe('BranchBladeSong')
  })
})

describe('known set names', () => {
  it.each(allDiscSetKeys)('recognises %s as written in the game', (key) => {
    const name = discNames[key]
    expect(parseSetSlot([`${name} [5]`])).toEqual({ setKey: key, slotKey: '5' })
    expect(parseSet([name])).toBe(key)
    // Two wrong characters
    const misread = `0${name.slice(1, -1)}1`
    expect(parseSetSlot([`${misread} [5]`]).setKey).toBe(key)
    expect(parseSet([misread])).toBe(key)
  })

  // If a new set fails this, its name is too close to another one for a scan
  // with two wrong characters to tell them apart.
  it('leaves room for two errors between every two names', () => {
    expect(maxSetNameErrors).toBeGreaterThanOrEqual(2)
    const names = allDiscSetKeys.map((key) =>
      discNames[key].replace(/\W/g, '').toLowerCase()
    )
    names.forEach((name, i) => {
      for (const other of names.slice(i + 1))
        expect(
          levenshteinDistance(name, other),
          `${name} and ${other}`
        ).toBeGreaterThan(2 * maxSetNameErrors)
    })
  })
})
