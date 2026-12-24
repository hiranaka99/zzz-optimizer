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
  mainStat = 'CRIT Rate 19.2%'
) {
  const card = [
    ...title,
    'Lv. 12/15',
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
