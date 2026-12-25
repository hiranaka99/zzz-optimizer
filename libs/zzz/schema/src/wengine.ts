import {
  zodBoolean,
  zodBoundedNumber,
  zodEnum,
  zodEnumWithDefault,
} from '@genshin-optimizer/common/database'
import {
  allLocationKeys,
  allWengineKeys,
  type MilestoneKey,
  type PhaseKey,
  validateLevelMilestone,
  wengineMaxLevel,
} from '@genshin-optimizer/zzz/consts'
import { z } from 'zod'
import { boundedNumber, isRecord, isUnknownKey } from './record'

export const wengineBaseSchema = z.object({
  key: zodEnum(allWengineKeys),
  level: zodBoundedNumber(1, wengineMaxLevel, 1),
  phase: zodBoundedNumber(1, 5, 1) as z.ZodType<PhaseKey>,
  modification: zodBoundedNumber(0, 5, 0) as z.ZodType<MilestoneKey>,
  location: zodEnumWithDefault(allLocationKeys, ''),
  lock: zodBoolean(),
})

export const wengineSchema = wengineBaseSchema.transform((data) => {
  const { sanitizedLevel: level, milestone: modification } =
    validateLevelMilestone(data.level, data.modification)

  return {
    ...data,
    level,
    modification,
  }
})

export type IWengine = z.infer<typeof wengineSchema>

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
    key: obj['key'] as IWengine['key'],
    level,
    phase: boundedNumber(obj['phase'], 1, 5) as PhaseKey,
    modification,
    location: locations.has(obj['location'])
      ? (obj['location'] as IWengine['location'])
      : '',
    lock: obj['lock'] === true,
  }
}
