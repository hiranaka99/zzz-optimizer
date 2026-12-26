import { levenshteinDistance } from '@genshin-optimizer/common/util'
import type { DiscSetKey, DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import {
  discMaxLevel,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import type { IDisc } from '@genshin-optimizer/zzz/schema'
import type { ReactNode } from 'react'
import { statMapEngMap } from './enStringMap'
import {
  parseLvlRarity,
  parseMainStatKeys,
  parseSet,
  parseSetSlot,
  parseSubstats,
} from './parse'
import type { CaptureFrame } from './prepareImage'
import type { Preprocessor } from './preprocessor'

export type OcrBox = {
  x: number
  y: number
  width: number
  height: number
}

export type OcrWordBox = OcrBox & {
  text: string
}

export type OcrTextLine = OcrBox & {
  text: string
  words: OcrWordBox[]
}

/**
 * A disc as read from a screenshot. The set is always present but undefined when
 * it wasn't recognised, so that it also clears a set chosen before the scan.
 */
export type ScannedDisc = Omit<IDisc, 'setKey'> & {
  setKey: DiscSetKey | undefined
}

export type Processed = {
  fileName: string
  image: Blob
  imageWidth: number
  imageHeight: number
  ocrLines: OcrTextLine[]
  disc?: ScannedDisc
  texts: ReactNode[]
  debugImgs?: Record<string, string> | undefined
}
export type Outstanding =
  | { f: File; fName: string }
  | { panel: CaptureFrame; fName: string }

export type Recognize = (
  png: ArrayBuffer,
  signal: AbortSignal
) => Promise<OcrTextLine[]>

export async function processEntry(
  entry: Outstanding,
  linesFromImage: Recognize,
  signal: AbortSignal,
  processor: Preprocessor,
  debug = false
): Promise<Processed> {
  // Dispatch once, even if a failed worker retries preview encoding on the page.
  let onInput!: (png: ArrayBuffer) => void
  const input = new Promise<ArrayBuffer>((resolve) => {
    onInput = resolve
  })
  const [{ effect, effectTop, ...preview }, ocrLines] = await Promise.all([
    processor.prepare(
      'panel' in entry ? entry.panel : entry.f,
      debug,
      signal,
      onInput
    ),
    input.then((png) => {
      signal.throwIfAborted()
      return linesFromImage(png, signal)
    }),
  ])
  const retProcessed: Processed = {
    fileName: entry.fName,
    ...preview,
    ocrLines: [],
    texts: [],
  }
  const whiteTexts = ocrLines.map((line) => line.text)
  const mainStatTextIndex = whiteTexts.findIndex(
    (t) => levenshteinDistance(t.toLowerCase(), 'main stat') < 2
  )
  const substatTextIndex = whiteTexts.findIndex(
    (t) => levenshteinDistance(t.toLowerCase(), 'sub-stats') < 2
  )
  const setEffectLabelIndex = whiteTexts.findIndex(
    (t) => levenshteinDistance(t.toLowerCase(), 'set effect') < 2
  )
  const setEffectTextIndex =
    setEffectLabelIndex === -1 ? whiteTexts.length : setEffectLabelIndex

  if (mainStatTextIndex === -1 || substatTextIndex === -1) {
    retProcessed.ocrLines = ocrLines
    retProcessed.texts.push(
      'Could not detect main stat, substats or set effect.'
    )
    return retProcessed
  }
  const setLvlTexts = whiteTexts.slice(0, mainStatTextIndex)
  const mainStatTexts = whiteTexts.slice(
    mainStatTextIndex + 1,
    substatTextIndex
  )
  const substatTexts = whiteTexts.slice(
    substatTextIndex + 1,
    setEffectTextIndex
  )
  retProcessed.ocrLines = ocrLines.filter(
    (_, i) =>
      i < setEffectTextIndex &&
      i !== mainStatTextIndex &&
      i !== substatTextIndex
  )
  if (!mainStatTexts.length || !substatTexts.length) {
    retProcessed.texts.push(
      'Could not detect main stat, substats or set effect.'
    )
    return retProcessed
  }

  // Join all text above the "Main Stat" text due to set text wrapping
  let { slotKey, setKey } = parseSetSlot([setLvlTexts.join('')])
  if (!setKey) {
    signal.throwIfAborted()
    const band = await linesFromImage(effect, signal)
    const titles = band.filter(
      (line) => levenshteinDistance(line.text.toLowerCase(), 'set effect') >= 2
    )
    if (titles.length) setKey = parseSet(titles.map((line) => line.text))
    for (const line of titles) {
      line.y += effectTop
      for (const word of line.words) word.y += effectTop
    }
    retProcessed.ocrLines.push(...titles)
    if (!setKey) {
      retProcessed.texts.push('Could not detect set key. Choose the disc set.')
    }
  }
  let { level, rarity } = parseLvlRarity(setLvlTexts)
  if (!rarity && level === undefined) {
    retProcessed.texts.push(
      'Could not detect rarity + level, assuming S Lv.15/15'
    )
  } else if (!rarity) {
    retProcessed.texts.push('Could not detect rarity, assuming S')
  } else if (level === undefined) {
    retProcessed.texts.push(
      `Could not detect level, assuming Lv.${discMaxLevel[rarity]}`
    )
  }
  rarity ??= 'S'
  level ??= discMaxLevel[rarity]
  let mainStatKey = parseMainStatKeys(mainStatTexts, slotKey)
  if (!mainStatKey) {
    mainStatKey = discSlotToMainStatKeys[slotKey ?? '1'][0]
    retProcessed.texts.push(
      `Could not detect main stat key, defaulting to ${statMapEngMap[mainStatKey]}`
    )
  } else if (!slotKey && mainStatKey) {
    slotKey = Object.entries(discSlotToMainStatKeys).find(([, keys]) =>
      keys.some((key) => key === mainStatKey)
    )?.[0] as DiscSlotKey
    if (slotKey)
      retProcessed.texts.push(
        `Could not detect slot key. inferring it to be ${slotKey}.`
      )
  }
  if (!slotKey) {
    slotKey = '1'
    retProcessed.texts.push('Could not detect slot key. assuming it to be 1.')
  }
  const substats = parseSubstats(substatTexts)
  const disc: ScannedDisc = {
    setKey,
    slotKey: slotKey!,
    level,
    rarity,
    mainStatKey,
    location: '',
    lock: false,
    trash: false,
    substats,
  }
  retProcessed.disc = disc
  return retProcessed
}
