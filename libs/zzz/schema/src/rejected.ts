import {
  allCharacterKeys,
  allDiscMainStatKeys,
  allDiscRarityKeys,
  allDiscSetKeys,
  allDiscSlotKeys,
  allDiscSubStatKeys,
  allWengineKeys,
  type DiscMainStatKey,
  type DiscSlotKey,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import type { IDisc } from './disc'
import { isRecord } from './record'

type KnownField =
  | 'setKey'
  | 'slotKey'
  | 'rarity'
  | 'mainStatKey'
  | 'substatKey'
  | 'characterKey'
  | 'wengineKey'

let knownValuesCache: Record<KnownField, Set<unknown>> | undefined
function getKnownValues() {
  return (knownValuesCache ??= {
    setKey: new Set<unknown>(allDiscSetKeys),
    slotKey: new Set<unknown>(allDiscSlotKeys),
    rarity: new Set<unknown>(allDiscRarityKeys),
    mainStatKey: new Set<unknown>(allDiscMainStatKeys),
    substatKey: new Set<unknown>(allDiscSubStatKeys),
    characterKey: new Set<unknown>(allCharacterKeys),
    wengineKey: new Set<unknown>(allWengineKeys),
  })
}

/** Why an uploaded row is not stored. Values are untrusted text from the file. */
export type RejectReason =
  | {
      /** `value` is unset if the file has none. */
      field: KnownField
      value?: string | undefined
    }
  | { field: 'mainStatSlot'; value: string; slotKey: DiscSlotKey }
  | { field: 'mainStatSubstat'; value: string }
  | { field: 'substats' }
  | { field: 'row' }

function unknownValue(
  field: KnownField,
  value: unknown
): { field: KnownField; value?: string | undefined }[] {
  if (getKnownValues()[field].has(value)) return []
  if (value === undefined || value === null) return [{ field }]
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  return [text.trim() ? { field, value: text } : { field }]
}

function substatRejectReasons(substats: unknown): RejectReason[] {
  if (substats === undefined) return []
  if (!Array.isArray(substats)) return [{ field: 'substats' }]
  const reasons: RejectReason[] = []
  const seen = new Set<string | undefined>()
  let unreadable = false
  for (const sub of substats) {
    if (!isRecord(sub)) {
      unreadable = true
      continue
    }
    const key = sub['key']
    if (key === '') continue
    for (const reason of unknownValue('substatKey', key)) {
      if (seen.has(reason.value)) continue
      seen.add(reason.value)
      reasons.push(reason)
    }
  }
  if (unreadable) reasons.push({ field: 'substats' })
  return reasons
}

/** Why an uploaded Agent or W-Engine is left out. Empty if it is known. */
export function keyRejectReasons(
  field: 'characterKey' | 'wengineKey',
  row: unknown
): RejectReason[] {
  return isRecord(row) ? unknownValue(field, row['key']) : [{ field: 'row' }]
}

/**
 * Reads an uploaded disc. `validate` alone replaces unknown values, which only
 * suits discs that are already stored.
 */
export function parseUploadedDisc(
  row: unknown,
  validate: (row: unknown) => IDisc | undefined
): { disc: IDisc } | { disc?: never; reasons: RejectReason[] } {
  if (!isRecord(row)) return { reasons: [{ field: 'row' }] }
  const knownValues = getKnownValues()
  const reasons: RejectReason[] = (
    ['setKey', 'slotKey', 'rarity', 'mainStatKey'] as const
  ).flatMap((field) => unknownValue(field, row[field]))
  const slotKey = row['slotKey'] as DiscSlotKey
  const value = row['mainStatKey'] as DiscMainStatKey
  if (
    knownValues.slotKey.has(slotKey) &&
    knownValues.mainStatKey.has(value) &&
    !discSlotToMainStatKeys[slotKey].includes(value)
  )
    reasons.push({ field: 'mainStatSlot', value, slotKey })
  reasons.push(...substatRejectReasons(row['substats']))
  if (reasons.length) return { reasons }
  const disc = validate(row)
  // With known values, only a substat equal to the main stat is refused.
  return disc ? { disc } : { reasons: [{ field: 'mainStatSubstat', value }] }
}
