import {
  zodArray,
  zodBoolean,
  zodBoundedNumber,
  zodEnumWithDefault,
} from '@genshin-optimizer/common/database'
import type {
  DiscMainStatKey,
  DiscRarityKey,
  DiscSlotKey,
  DiscSubStatKey,
} from '@genshin-optimizer/zzz/consts'
import {
  allDiscMainStatKeys,
  allDiscRarityKeys,
  allDiscSetKeys,
  allDiscSlotKeys,
  allDiscSubStatKeys,
  allLocationKeys,
  discMaxLevel,
  discSlotToMainStatKeys,
  discSubstatRollData,
  statKeyTextMap,
} from '@genshin-optimizer/zzz/consts'
import { z } from 'zod'
import { boundedNumber, isRecord, isTimestamp, isUnknownKey } from './record'

export const substatSchema = z.object({
  key: zodEnumWithDefault([...allDiscSubStatKeys, ''] as const, ''),
  upgrades: zodBoundedNumber(0, 6, 0),
})

const substatValidationSchema = z.object({
  key: z.string(),
  upgrades: z.number().default(0),
})

export const discSchema = z.object({
  setKey: zodEnumWithDefault(allDiscSetKeys, allDiscSetKeys[0]),
  slotKey: zodEnumWithDefault(allDiscSlotKeys, '1'),
  level: zodBoundedNumber(0, 15, 0),
  rarity: zodEnumWithDefault(allDiscRarityKeys, 'S'),
  mainStatKey: zodEnumWithDefault(allDiscMainStatKeys, allDiscMainStatKeys[0]),
  substats: zodArray(substatSchema),
  location: zodEnumWithDefault(allLocationKeys, ''),
  lock: zodBoolean(),
  trash: zodBoolean(),
  /** When the disc was added. Discs from before this was stored have none. */
  addedDate: z.number().refine(isTimestamp).optional().catch(undefined),
})

export type ISubstat = z.infer<typeof substatSchema>
export type IDisc = z.infer<typeof discSchema>

export function parseSubstats(
  substats: ISubstat[],
  _rarity: DiscRarityKey,
  allowZeroSub = false
): ISubstat[] {
  return substats
    .filter((sub) => sub.key !== '' && (allowZeroSub || sub.upgrades > 0))
    .map((sub) => ({
      key: sub.key as DiscSubStatKey,
      upgrades: sub.upgrades,
    }))
}

export function applyDiscRules(
  data: IDisc,
  allowZeroSub = false
): IDisc | undefined {
  const { slotKey, rarity } = data
  let { level, mainStatKey } = data

  if (level > discMaxLevel[rarity]) level = 0

  const plausibleMainStats = discSlotToMainStatKeys[slotKey]
  if (!plausibleMainStats.includes(mainStatKey)) {
    mainStatKey = plausibleMainStats[0]
  }

  const substats = parseSubstats(data.substats, rarity, allowZeroSub)

  if (substats.find((sub) => sub.key === mainStatKey)) return undefined

  return { ...data, level, mainStatKey, substats }
}

function enumParser<T extends string>(
  allowed: ReadonlySet<unknown>,
  fallback: T
) {
  return (value: unknown) => (allowed.has(value) ? (value as T) : fallback)
}

const allowedSetKeys = new Set<unknown>(allDiscSetKeys)
const allowedSlotKeys = new Set<unknown>(allDiscSlotKeys)
const allowedRarityKeys = new Set<unknown>(allDiscRarityKeys)
const allowedMainStatKeys = new Set<unknown>(allDiscMainStatKeys)
const allowedLocationKeys = new Set<unknown>(allLocationKeys)
const allowedSubstatKeys = new Set<unknown>(allDiscSubStatKeys)

const setKey = enumParser(allowedSetKeys, allDiscSetKeys[0])
const slotKey = enumParser(allowedSlotKeys, '1')
const rarity = enumParser(allowedRarityKeys, 'S')
const mainStatKey = enumParser(allowedMainStatKeys, allDiscMainStatKeys[0])
const location = enumParser(allowedLocationKeys, '')
const substatKey = enumParser(allowedSubstatKeys, '')

function hasUnknownDiscValue(obj: Record<string, unknown>) {
  const set = obj['setKey']
  const slot = obj['slotKey']
  const rank = obj['rarity']
  const main = obj['mainStatKey']
  if (
    isUnknownKey(set, allowedSetKeys) ||
    isUnknownKey(slot, allowedSlotKeys) ||
    isUnknownKey(rank, allowedRarityKeys) ||
    isUnknownKey(main, allowedMainStatKeys) ||
    isUnknownKey(obj['location'], allowedLocationKeys)
  )
    return true
  if (
    allowedSlotKeys.has(slot) &&
    allowedMainStatKeys.has(main) &&
    !discSlotToMainStatKeys[slot as DiscSlotKey].includes(
      main as DiscMainStatKey
    )
  )
    return true
  const rows = obj['substats']
  if (Array.isArray(rows)) {
    for (const row of rows)
      if (isRecord(row) && isUnknownKey(row['key'], allowedSubstatKeys))
        return true
  }
  return false
}

function parseSubstatArray(input: unknown): ISubstat[] {
  if (!Array.isArray(input)) return []
  const stats: ISubstat[] = []
  for (const row of input) {
    // zodArray catches errors on the whole array, not each object.
    if (!isRecord(row)) return []
    stats.push({
      key: substatKey(row['key']),
      upgrades: boundedNumber(row['upgrades'], 0, 6),
    })
  }
  return stats
}

/** Like discSchema, sets no date on a disc that has none. */
function withAddedDate(obj: Record<string, unknown>, disc: IDisc): IDisc {
  if ('addedDate' in obj) {
    const date = obj['addedDate']
    disc.addedDate = isTimestamp(date) ? date : undefined
  }
  return disc
}

/** Fast equivalent of discSchema for individual inventory records. */
export function parseDisc(obj: unknown): IDisc | undefined {
  if (!isRecord(obj)) return undefined
  const disc: IDisc = {
    setKey: setKey(obj['setKey']),
    slotKey: slotKey(obj['slotKey']),
    level: boundedNumber(obj['level'], 0, 15),
    rarity: rarity(obj['rarity']),
    mainStatKey: mainStatKey(obj['mainStatKey']),
    substats: parseSubstatArray(obj['substats']),
    location: location(obj['location']),
    lock: obj['lock'] === true,
    trash: obj['trash'] === true,
  }
  return withAddedDate(obj, disc)
}

export function validateDisc(
  obj: unknown,
  allowZeroSub = false
): IDisc | undefined {
  return readDisc(obj, allowZeroSub)?.disc
}

export type StoredDiscResult =
  | { disc: IDisc; repaired: boolean; unknown?: false }
  | { disc?: never; repaired?: never; unknown: true }

/** Stored JSON must match byte for byte for optimistic equipment commits. */
export function parseStoredDisc(raw: string): StoredDiscResult | undefined {
  let obj: unknown
  try {
    obj = JSON.parse(raw)
  } catch {
    return undefined
  }
  if (!isRecord(obj)) return undefined
  if (hasUnknownDiscValue(obj)) return { unknown: true }
  return readDisc(obj, false, raw)
}

function readDisc(obj: unknown, allowZeroSub: boolean, raw?: string) {
  if (!isRecord(obj)) return undefined
  const set = setKey(obj['setKey'])
  const slot = slotKey(obj['slotKey'])
  const rank = rarity(obj['rarity'])
  const level = boundedNumber(obj['level'], 0, discMaxLevel[rank])
  const allowed = discSlotToMainStatKeys[slot]
  const requested = mainStatKey(obj['mainStatKey'])
  const main = allowed.includes(requested) ? requested : allowed[0]
  const owner = location(obj['location'])
  const lock = obj['lock'] === true
  const trash = obj['trash'] === true
  const addedDate = obj['addedDate']

  // All strings here are enum keys without JSON escapes. Compare tokens as
  // we go, including key order, whitespace and numeric spelling, without
  // constructing a second copy of the serialized disc.
  let offset = 0
  function match(token: string) {
    if (raw === undefined) return
    if (raw.startsWith(token, offset)) offset += token.length
    else raw = undefined
  }
  if (raw !== undefined) {
    match('{"setKey":"')
    match(set)
    match('","rarity":"')
    match(rank)
    match('","level":')
    match(String(level))
    match(',"slotKey":"')
    match(slot)
    match('","mainStatKey":"')
    match(main)
    match('","substats":[')
  }
  const rows = obj['substats']
  // Only storage reads own the JSON.parse result. Compact those rows in
  // place and retain each canonical substat. Imports must stay isolated.
  const substats: ISubstat[] =
    raw !== undefined && Array.isArray(rows) ? rows : []
  let count = 0
  let conflict = false
  if (Array.isArray(rows)) {
    for (const row of rows) {
      // A malformed element resets the entire array, including conflicts.
      if (!isRecord(row)) {
        count = 0
        conflict = false
        raw = undefined
        break
      }
      const key = substatKey(row['key'])
      const upgrades = boundedNumber(row['upgrades'], 0, 6)
      if (!key || (!allowZeroSub && !upgrades)) continue
      if (key === main) conflict = true
      if (raw !== undefined) {
        match(count ? ',{"key":"' : '{"key":"')
        match(key)
        match('","upgrades":')
        match(String(upgrades))
        match('}')
      }
      substats[count++] =
        raw === undefined ? { key, upgrades } : (row as ISubstat)
    }
  }
  if (conflict) return undefined
  substats.length = count
  if (raw !== undefined) {
    match('],"location":"')
    match(owner)
    match('","lock":')
    match(String(lock))
    match(',"trash":')
    match(String(trash))
    if (isTimestamp(addedDate)) match(`,"addedDate":${addedDate}`)
    match('}')
  }
  if (offset === raw?.length) return { disc: obj as IDisc, repaired: false }
  const disc: IDisc = {
    setKey: set,
    rarity: rank,
    level,
    slotKey: slot,
    mainStatKey: main,
    substats,
    location: owner,
    lock,
    trash,
  }
  return { disc: withAddedDate(obj, disc), repaired: true }
}

const discValidationBaseSchema = z.object({
  mainStatKey: z.string(),
  rarity: zodEnumWithDefault(allDiscRarityKeys, 'S'),
  level: z.number().default(0),
  substats: z.array(substatValidationSchema).default([]),
})

export const discValidationSchema = discValidationBaseSchema.superRefine(
  (disc, ctx) => {
    const { mainStatKey, rarity, level, substats } = disc
    const minSubstats = rarity === allDiscRarityKeys[0] ? 3 : 2

    const dupSubIndex = substats.findIndex((sub) => sub.key === mainStatKey)
    if (dupSubIndex > -1) {
      ctx.addIssue({
        code: 'custom',
        path: ['substats', dupSubIndex, 'key'],
        message: `Substat at row ${dupSubIndex + 1} with ${statKeyTextMap[mainStatKey]} is the same as mainstat.`,
      })
    }

    if (substats.length >= minSubstats) {
      const totalUpgrades = substats.reduce(
        (sum, item) => sum + item.upgrades,
        0
      )
      const { low, high } = discSubstatRollData[rarity]
      const lowerBound = low + Math.floor(level / 3)
      const upperBound = high + Math.floor(level / 3)

      if (totalUpgrades > upperBound) {
        ctx.addIssue({
          code: 'custom',
          path: ['substats'],
          message: `${rarity}-rank disc (level ${level}) should have no more than ${upperBound} upgrades. It currently has ${totalUpgrades} upgrades.`,
        })
      } else if (totalUpgrades < lowerBound) {
        ctx.addIssue({
          code: 'custom',
          path: ['substats'],
          message: `${rarity}-rank disc (level ${level}) should have at least ${lowerBound} upgrades. It currently has ${totalUpgrades} upgrades.`,
        })
      }
    } else {
      ctx.addIssue({
        code: 'custom',
        path: ['substats'],
        message: `${rarity}-rank disc (level ${level}) should have at least ${minSubstats} substats. It currently has ${substats.length} substats.`,
      })
    }

    if (substats.length < 4) {
      const substat = substats.find((sub) => sub.upgrades > 1)
      if (substat) {
        const subIndex = substats.indexOf(substat)
        ctx.addIssue({
          code: 'custom',
          path: ['substats', subIndex, 'upgrades'],
          message: `Substat ${statKeyTextMap[substat.key as keyof typeof statKeyTextMap] ?? substat.key} has > 1 upgrade, but not all substats are unlocked.`,
        })
      }
    }
  }
)

export function validateDiscWithErrors(disc: Partial<IDisc>) {
  const validatedDisc = validateDisc(disc)
  const result = discValidationSchema.safeParse(disc)

  const errors = result.success
    ? []
    : result.error.issues.map((issue) => issue.message)

  return { validatedDisc, errors }
}
