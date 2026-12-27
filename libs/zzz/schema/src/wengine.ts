import {
  allLocationKeys,
  allWengineKeys,
  type LocationKey,
  type MilestoneKey,
  type PhaseKey,
  validateLevelMilestone,
  type WengineKey,
  wengineMaxLevel,
} from '@genshin-optimizer/zzz/consts'
import { boundedNumber, isRecord, isUnknownKey } from './record'

export type IWengine = {
  key: WengineKey
  level: number
  phase: PhaseKey
  modification: MilestoneKey
  location: LocationKey
  lock: boolean
}

const engineKeys = new Set<unknown>(allWengineKeys)
const locations = new Set<unknown>(allLocationKeys)

export function isUnknownStoredWengine(obj: unknown): boolean {
  return (
    isRecord(obj) &&
    (isUnknownKey(obj['key'], engineKeys) ||
      isUnknownKey(obj['location'], locations))
  )
}

export function parseWengine(obj: unknown): IWengine | undefined {
  if (!isRecord(obj) || !engineKeys.has(obj['key'])) return undefined
  const { sanitizedLevel: level, milestone: modification } =
    validateLevelMilestone(
      boundedNumber(obj['level'], 1, wengineMaxLevel),
      boundedNumber(obj['modification'], 0, 5) as MilestoneKey
    )
  return {
    key: obj['key'] as WengineKey,
    level,
    phase: boundedNumber(obj['phase'], 1, 5) as PhaseKey,
    modification,
    location: locations.has(obj['location'])
      ? (obj['location'] as LocationKey)
      : '',
    lock: obj['lock'] === true,
  }
}
