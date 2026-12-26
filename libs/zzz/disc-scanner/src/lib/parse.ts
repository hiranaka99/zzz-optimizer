import { levenshteinDistance } from '@genshin-optimizer/common/util'
import type { DiscRarityKey, DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import {
  allDiscMainStatKeys,
  allDiscSetKeys,
  allDiscSubStatKeys,
  type DiscSetKey,
  discMaxLevel,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import type { ISubstat } from '@genshin-optimizer/zzz/schema'
import { misreadCharactersInSubstatMap } from './consts'
import { statMapEngMap } from './enStringMap'

/** small utility function used by most string parsing functions below */
type KeyDist<T extends string> = [T, number]
function getBestKeyDist<T extends string>(hams: Array<KeyDist<T>>) {
  const minHam = Math.min(...hams.map(([, ham]) => ham))
  const keys = hams.filter(([, ham]) => ham === minHam).map(([key]) => key)
  return keys
}
function findBestKeyDist<T extends string>(
  str: string,
  keys: readonly T[]
): T | undefined {
  if (!keys.length) return undefined
  if (keys.length === 1) return keys[0]
  const kdist: Array<KeyDist<T>> = []
  for (const key of keys)
    kdist.push([key, levenshteinDistance(str, statMapEngMap[key] ?? key)])
  return getBestKeyDist(kdist)[0]
}

// Only letters and digits count. The game and the keys differ in case, as in
// "King of the Summit" and KingOfTheSummit.
const normalizeSetName = (name: string) => name.replace(/\W/g, '').toLowerCase()
const setNames = allDiscSetKeys.map((key): [DiscSetKey, string] => [
  key,
  normalizeSetName(key),
])
/**
 * The most reading errors a set name may have. It is under half the difference
 * between the two most similar names, so a name with this many errors is still
 * closer to its own set than to any other.
 */
export const maxSetNameErrors = Math.floor(
  (Math.min(
    ...setNames.flatMap(([, name], i) =>
      setNames.slice(i + 1).map(([, other]) => levenshteinDistance(name, other))
    )
  ) -
    1) /
    2
)
function findSetKey(text: string): DiscSetKey | undefined {
  const name = normalizeSetName(text)
  return setNames.find(
    ([, known]) => levenshteinDistance(name, known) <= maxSetNameErrors
  )?.[0]
}

export function parseSetSlot(texts: string[]) {
  let setKeyStr = '',
    slotKey = ''
  for (const text of texts) {
    const match = /(.*)\[([123456])\]/.exec(text)

    if (match) {
      setKeyStr = match[1]
      slotKey = match[2]
      break
    }
  }
  // The slot counts even if the name before it wasn't read.
  if (!slotKey) return { setKey: undefined, slotKey: undefined }
  return { setKey: findSetKey(setKeyStr), slotKey: slotKey as DiscSlotKey }
}
export function parseSet(texts: string[]): DiscSetKey | undefined {
  for (const text of texts) {
    const setKey = findSetKey(text)
    if (setKey) return setKey
  }
  return undefined
}
const findRarity = (maxLvl: number) =>
  Object.entries(discMaxLevel).find(([, max]) => maxLvl === max)?.[0] as
    | DiscRarityKey
    | undefined
/** Either value is undefined if it wasn't read. Level 0 is a value. */
export function parseLvlRarity(texts: string[]): {
  level: number | undefined
  rarity: DiscRarityKey | undefined
} {
  // Both numbers as the game shows them. Stray characters around them don't matter.
  for (const text of texts) {
    const match = /Lv.\s*([01][0-9])\/([01][0-9])/.exec(text)
    const rarity = match && findRarity(Number.parseInt(match[2]))
    if (rarity) return { level: Number.parseInt(match[1]), rarity }
  }
  // Read the two numbers separately, as either may be garbled. A number that
  // runs on into other characters is not read, as it may be a longer one.
  for (const text of texts) {
    const maxLvl = /Lv[^/]*\/\s*(\d{1,2})(?!\w)/.exec(text)
    const rarity = maxLvl ? findRarity(Number.parseInt(maxLvl[1])) : undefined
    const lvl = /Lv[^\w/]*([01]\d)(?!\s*\w)/.exec(text)
    let level = lvl ? Number.parseInt(lvl[1]) : undefined
    // A level the disc can't have was misread.
    if (level !== undefined && level > discMaxLevel[rarity ?? 'S'])
      level = undefined
    if (level !== undefined || rarity) return { level, rarity }
  }
  return { level: undefined, rarity: undefined }
}
export function parseMainStatKeys(texts: string[], slotKey?: DiscSlotKey) {
  const keys = slotKey ? discSlotToMainStatKeys[slotKey] : allDiscMainStatKeys
  if (keys.length === 1) return keys[0]
  for (const text of texts) {
    const isPercent = text.includes('%')
    const filteredKeys = keys.filter((key) => isPercent === key.endsWith('_'))
    for (const key of filteredKeys) {
      if (text.includes(statMapEngMap[key])) return key
    }
  }
  return undefined
}

export function parseSubstats(texts: string[]): ISubstat[] {
  const substats: ISubstat[] = []
  for (let text of texts) {
    // Apply OCR character corrections (e.g., '#' → '+') before parsing substats
    for (const { pattern, replacement } of misreadCharactersInSubstatMap) {
      text = text.replace(pattern, replacement)
    }
    const isPercent = text.includes('%')
    const match = /([a-zA-Z\s]+)\s*(\+(\d))?/.exec(text)
    if (match) {
      const statStr = match[1].trim()
      const key = findBestKeyDist(
        statStr,
        allDiscSubStatKeys.filter((key) => isPercent === key.endsWith('_'))
      )
      if (!key) continue
      substats.push({
        key,
        upgrades: match[3] ? Number.parseInt(match[3]) + 1 : 1,
      })
    }
  }
  return substats.slice(0, 4)
}
