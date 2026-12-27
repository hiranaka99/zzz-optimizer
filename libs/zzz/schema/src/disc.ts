import {
  zodArray,
  zodBoolean,
  zodBoundedNumber,
  zodEnumWithDefault,
} from '@genshin-optimizer/common/database'
import type {
  DiscMainStatKey,
  DiscSlotKey,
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

/** Like discSchema, sets no date on a disc that has none. */
function withAddedDate(obj: Record<string, unknown>, disc: IDisc): IDisc {
  if ('addedDate' in obj) {
    const date = obj['addedDate']
    disc.addedDate = isTimestamp(date) ? date : undefined
  }
  return disc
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
  const disc = validateDisc(obj)
  return disc ? { disc, repaired: JSON.stringify(disc) !== raw } : undefined
}

export function validateDisc(obj: unknown): IDisc | undefined {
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
  const rows = obj['substats']
  const substats: ISubstat[] = []
  if (Array.isArray(rows)) {
    for (const row of rows) {
      // A malformed element resets the entire array, including conflicts.
      if (!isRecord(row)) {
        substats.length = 0
        break
      }
      const key = substatKey(row['key'])
      const upgrades = boundedNumber(row['upgrades'], 0, 6)
      if (key && upgrades) substats.push({ key, upgrades })
    }
  }
  if (substats.some(({ key }) => key === main)) return undefined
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
  return withAddedDate(obj, disc)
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
