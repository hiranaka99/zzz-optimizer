import {
  allCharacterKeys,
  allDiscMainStatKeys,
  allDiscRarityKeys,
  allDiscSetKeys,
  allDiscSlotKeys,
  allWengineKeys,
  type DiscMainStatKey,
  type DiscSlotKey,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import { isRecord } from './record'

const knownValues = {
  setKey: new Set<unknown>(allDiscSetKeys),
  slotKey: new Set<unknown>(allDiscSlotKeys),
  rarity: new Set<unknown>(allDiscRarityKeys),
  mainStatKey: new Set<unknown>(allDiscMainStatKeys),
  characterKey: new Set<unknown>(allCharacterKeys),
  wengineKey: new Set<unknown>(allWengineKeys),
}

/** Why an uploaded row is not stored. Values are untrusted text from the file. */
export type RejectReason =
  | {
      /** `value` is unset if the file has none. */
      field: keyof typeof knownValues
      value?: string | undefined
    }
  | { field: 'mainStatSlot'; value: string; slotKey: DiscSlotKey }
  | { field: 'substats'; value: string }
  | { field: 'row' }

function unknownValue(
  field: keyof typeof knownValues,
  value: unknown
): RejectReason[] {
  if (knownValues[field].has(value)) return []
  if (value === undefined || value === null) return [{ field }]
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  return [text.trim() ? { field, value: text } : { field }]
}

export function unknownCharacterKey(row: unknown): RejectReason[] {
  return isRecord(row)
    ? unknownValue('characterKey', row['key'])
    : [{ field: 'row' }]
}

export function unknownWengineKey(row: unknown): RejectReason[] {
  return isRecord(row)
    ? unknownValue('wengineKey', row['key'])
    : [{ field: 'row' }]
}

/**
 * What an uploaded disc has that the app doesn't know. `validateDisc` replaces
 * such values, which only suits discs that are already stored.
 */
export function unknownDiscValues(row: unknown): RejectReason[] {
  if (!isRecord(row)) return [{ field: 'row' }]
  const reasons = (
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
  return reasons
}
