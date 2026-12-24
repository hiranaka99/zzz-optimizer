import type { Preprocessor } from './preprocessor'
import type { OcrTextLine } from './processImg'
import { processEntry } from './processImg'

const line = (text: string): OcrTextLine => ({
  text,
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  words: [],
})

/** Scan a card whose title and set effect are read as the given lines. */
function scan(
  title: string[],
  setEffect: string[],
  mainStat = 'CRIT Rate 19.2%',
  level = 'Lv. 12/15'
) {
  const card = [
    ...title,
    level,
    'Main Stat',
    mainStat,
    'Sub-Stats',
    mainStat.startsWith('ATK') ? 'DEF +2 14.4%' : 'ATK +2 9%',
    'PEN 9',
  ]
  const cardImage = new ArrayBuffer(1)
  const effect = new ArrayBuffer(2)
  const processor = {
    prepare: async (
      _source: unknown,
      _debug: boolean,
      _signal: AbortSignal,
      onInput: (png: ArrayBuffer) => void
    ) => {
      onInput(cardImage)
      return {
        image: new Blob(),
        imageWidth: 480,
        imageHeight: 860,
        effect,
        effectTop: 570,
      }
    },
  } as unknown as Preprocessor
  return processEntry(
    { f: new File([], 'disc.png'), fName: 'disc.png' },
    async (png) =>
      (png === effect ? ['Set Effect', ...setEffect] : card).map(line),
    new AbortController().signal,
    processor
  )
}

const stats = {
  level: 12,
  rarity: 'S',
  mainStatKey: 'crit_',
  substats: [
    { key: 'atk_', upgrades: 3 },
    { key: 'pen', upgrades: 1 },
  ],
}
const noSet = 'Could not detect set key. Choose the disc set.'

it('reads a known set from the title without a message', async () => {
  const { disc, texts } = await scan(['Branch & Blade', 'Song [4]'], [])
  expect(disc).toMatchObject({
    ...stats,
    setKey: 'BranchBladeSong',
    slotKey: '4',
  })
  expect(texts).toEqual([])
})

it('asks for the set of an unknown disc and keeps everything else', async () => {
  const { disc, texts } = await scan(
    ['Gilded Lantern', 'Waltz [4]'],
    ['Gilded Lantern Waltz']
  )
  expect(disc).toMatchObject({ ...stats, slotKey: '4' })
  expect(disc?.setKey).toBeUndefined()
  expect(texts).toEqual([noSet])
})

it('takes the set from the set effect and the slot from an unreadable title', async () => {
  const { disc, texts } = await scan(
    ['8r@n# Bl~~ 5g [4]'],
    ['Branch 8 Blade Song']
  )
  expect(disc).toMatchObject({
    ...stats,
    setKey: 'BranchBladeSong',
    slotKey: '4',
  })
  expect(texts).toEqual([])
})

it('keeps the slot of a title without a readable name', async () => {
  // Without the slot, ATK as the main stat would put this disc in slot 4.
  const { disc, texts } = await scan(['[6]'], ['Swing Jazz'], 'ATK 30%')
  expect(disc).toMatchObject({
    setKey: 'SwingJazz',
    slotKey: '6',
    mainStatKey: 'atk_',
  })
  expect(texts).toEqual([])
})

it('asks for the set when no set text was read', async () => {
  const { disc, texts } = await scan([], [])
  expect(disc).toMatchObject(stats)
  expect(disc?.setKey).toBeUndefined()
  expect(texts).toContain(noSet)
})

describe('level and rarity', () => {
  const scanLevel = (level: string) =>
    scan(['Swing Jazz [4]'], [], undefined, level)

  it.each([
    ['Lv. 00/15', 0, 'S'],
    ['Lv. 00/12', 0, 'A'],
    ['Lv. 00/9', 0, 'B'],
    ['Lv. 00/09', 0, 'B'],
    ['Lv. 09/9', 9, 'B'],
    ['Lv. 00 / 9', 0, 'B'],
  ])('reads %s without a message', async (text, level, rarity) => {
    const { disc, texts } = await scanLevel(text)
    expect(disc).toMatchObject({ level, rarity })
    expect(texts).toEqual([])
  })

  it.each([
    ['Lv. 03/15', 3, 'S'],
    ['Lv. 15/15', 15, 'S'],
    ['Lv. 09/12', 9, 'A'],
    ['Lv. 03/09', 3, 'B'],
    ['Lv.03/15', 3, 'S'],
    ['x Lv. 03/15S', 3, 'S'],
    ['Lv. 03/150', 3, 'S'],
  ])(
    'reads %s, also with other spacing or stray characters',
    async (text, level, rarity) => {
      const { disc, texts } = await scanLevel(text)
      expect(disc).toMatchObject({ level, rarity })
      expect(texts).toEqual([])
    }
  )

  it.each([
    ['Lv. 00/1S', 0],
    ['Lv. 03/', 3],
    ['Lv. 03', 3],
    // No rarity has these maximum levels.
    ['Lv. 03/13', 3],
    ['Lv. 00/8', 0],
    // Not a 9: the number goes on.
    ['Lv. 00/95', 0],
    ['Lv. 00/9S', 0],
  ])('keeps the level of %s and assumes the rarity', async (text, level) => {
    const { disc, texts } = await scanLevel(text)
    expect(disc).toMatchObject({ level, rarity: 'S' })
    expect(texts).toEqual(['Could not detect rarity, assuming S'])
  })

  it.each([
    ['Lv. O0/15', 'S', 15],
    ['Lv. O0/12', 'A', 12],
    ['Lv. /12', 'A', 12],
    ['Lv. OO/9', 'B', 9],
    // Not Lv. 0 or Lv. 12: the number goes on.
    ['Lv. 001/12', 'A', 12],
    ['Lv. 12 3/15', 'S', 15],
    // A B-rank disc can't have this level.
    ['Lv. 12/9', 'B', 9],
  ])(
    'keeps the rarity of %s and assumes its maximum level',
    async (text, rarity, level) => {
      const { disc, texts } = await scanLevel(text)
      expect(disc).toMatchObject({ level, rarity })
      expect(texts).toEqual([`Could not detect level, assuming Lv.${level}`])
    }
  )

  it.each(['Lv. OO/1S', 'Lv. O0/125', 'Lv. 00715', 'Lv. 19/1S', '00/12', ''])(
    'assumes both for "%s"',
    async (text) => {
      const { disc, texts } = await scanLevel(text)
      expect(disc).toMatchObject({ level: 15, rarity: 'S' })
      expect(texts).toEqual([
        'Could not detect rarity + level, assuming S Lv.15/15',
      ])
    }
  )
})
