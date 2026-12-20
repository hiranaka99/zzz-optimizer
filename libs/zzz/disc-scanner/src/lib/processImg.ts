import { levenshteinDistance } from '@genshin-optimizer/common/util'
import type { DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import { discSlotToMainStatKeys } from '@genshin-optimizer/zzz/consts'
import type { IDisc } from '@genshin-optimizer/zzz/zood'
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

export type Processed = {
  fileName: string
  image: Blob
  imageWidth: number
  imageHeight: number
  ocrLines: OcrTextLine[]
  disc?: IDisc
  texts: ReactNode[]
  debugImgs?: Record<string, string> | undefined
}
export type Outstanding =
  | { f: File; fName: string }
  | { panel: CaptureFrame; fName: string }

/** Matches processEntry slices: setLvl, mainStat, substat, and optionally setEffect texts. */
function ocrLinesForPreview(
  ocrLines: OcrTextLine[],
  mainStatTextIndex: number,
  substatTextIndex: number,
  setEffectTextIndex: number,
  setEffectLabelIndex: number,
  includeSetEffectLines: boolean
): OcrTextLine[] {
  return ocrLines.filter((_, i) => {
    if (i === mainStatTextIndex || i === substatTextIndex) return false
    if (setEffectLabelIndex !== -1 && i === setEffectLabelIndex) return false
    if (i < mainStatTextIndex) return true
    if (i > mainStatTextIndex && i < substatTextIndex) return true
    if (i > substatTextIndex && i < setEffectTextIndex) return true
    if (includeSetEffectLines && i > setEffectTextIndex) return true
    return false
  })
}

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
  const { ocr, ...preview } = await processor.prepare(
    'panel' in entry ? entry.panel : entry.f,
    debug,
    signal
  )
  signal.throwIfAborted()
  const ocrLines = await linesFromImage(ocr, signal)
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
  let setEffectTextIndex = setEffectLabelIndex
  if (setEffectTextIndex === -1) setEffectTextIndex = whiteTexts.length - 1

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
  const setEffectTexts = whiteTexts.slice(setEffectTextIndex + 1)
  if (
    setLvlTexts.length === 0 ||
    mainStatTexts.length === 0 ||
    substatTexts.length === 0
  ) {
    retProcessed.ocrLines = ocrLinesForPreview(
      ocrLines,
      mainStatTextIndex,
      substatTextIndex,
      setEffectTextIndex,
      setEffectLabelIndex,
      true
    )
    retProcessed.texts.push(
      'Could not detect main stat, substats or set effect.'
    )
    return retProcessed
  }

  // Join all text above the "Main Stat" text due to set text wrapping
  let { slotKey, setKey } = parseSetSlot([setLvlTexts.join('')])
  const setFromHeader = !!setKey
  if (!setKey) {
    if (setEffectTexts.length) setKey = parseSet(setEffectTexts)
    if (!setKey) {
      setKey = 'AstralVoice'
      retProcessed.texts.push(
        'Could not detect set key. Assuming Astral Voice.'
      )
    }
  }
  let { level, rarity } = parseLvlRarity(setLvlTexts)
  if (!rarity || !level) {
    retProcessed.texts.push(
      'Could not detect rarity + level, assuming S Lv.15/15'
    )
    rarity = 'S'
    level = 15
  }
  let mainStatKey = parseMainStatKeys(mainStatTexts, slotKey)
  if (!mainStatKey) {
    mainStatKey = discSlotToMainStatKeys[slotKey!][0]
    retProcessed.texts.push(
      `Could not detect main stat key, defaulting to ${statMapEngMap[mainStatKey]}`
    )
  } else if (!slotKey && mainStatKey) {
    slotKey = Object.entries(discSlotToMainStatKeys).find(([_, v]) =>
      v.includes(mainStatKey as any)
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
  const disc: IDisc = {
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
  retProcessed.ocrLines = ocrLinesForPreview(
    ocrLines,
    mainStatTextIndex,
    substatTextIndex,
    setEffectTextIndex,
    setEffectLabelIndex,
    !setFromHeader
  )
  return retProcessed
}
