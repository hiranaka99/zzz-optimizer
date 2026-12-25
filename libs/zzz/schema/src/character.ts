import { zodBoundedNumber, zodEnum } from '@genshin-optimizer/common/database'
import { clamp } from '@genshin-optimizer/common/util'
import {
  allCharacterKeys,
  coreByLevel,
  type MilestoneKey,
  skillByLevel,
  validateLevelMilestone,
} from '@genshin-optimizer/zzz/consts'
import { z } from 'zod'
import { boundedNumber, isRecord, isUnknownKey } from './record'

const characterBase = z.object({
  key: zodEnum(allCharacterKeys),
  level: zodBoundedNumber(1, 60, 1),
  promotion: zodBoundedNumber(0, 5, 0) as z.ZodType<MilestoneKey>,
  mindscape: zodBoundedNumber(0, 6, 0),
  core: z.number().catch(0),
  dodge: z.number().catch(1),
  basic: z.number().catch(1),
  chain: z.number().catch(1),
  special: z.number().catch(1),
  assist: z.number().catch(1),
  potential: zodBoundedNumber(0, 6, 0),
})
export const characterSchema = characterBase.transform(normalizeCharacter)
function normalizeCharacter(data: z.infer<typeof characterBase>) {
  const { sanitizedLevel: level, milestone: promotion } =
    validateLevelMilestone(data.level, data.promotion)

  // Clamp skills to promotion-dependent limits
  const skillMax = skillByLevel(level)
  const coreMax = coreByLevel(level)

  return {
    ...data,
    level,
    promotion,
    core: clamp(data.core, 0, coreMax),
    dodge: clamp(data.dodge, 1, skillMax),
    basic: clamp(data.basic, 1, skillMax),
    chain: clamp(data.chain, 1, skillMax),
    special: clamp(data.special, 1, skillMax),
    assist: clamp(data.assist, 1, skillMax),
  }
}

export type ICharacter = z.infer<typeof characterSchema>

export const skillKeys = [
  'dodge',
  'basic',
  'chain',
  'special',
  'assist',
] as const
export type SkillKey = (typeof skillKeys)[number]
export type ICharacterSkill = Pick<ICharacter, SkillKey>

const characterKeys = new Set<unknown>(allCharacterKeys)

export function isUnknownStoredCharacter(obj: unknown): boolean {
  return isRecord(obj) && isUnknownKey(obj['key'], characterKeys)
}
function numberOr(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

export function parseCharacter(obj: unknown): ICharacter | undefined {
  if (!isRecord(obj) || !characterKeys.has(obj['key'])) return undefined
  return normalizeCharacter({
    key: obj['key'] as ICharacter['key'],
    level: boundedNumber(obj['level'], 1, 60),
    promotion: boundedNumber(obj['promotion'], 0, 5) as MilestoneKey,
    mindscape: boundedNumber(obj['mindscape'], 0, 6),
    core: numberOr(obj['core'], 0),
    dodge: numberOr(obj['dodge'], 1),
    basic: numberOr(obj['basic'], 1),
    chain: numberOr(obj['chain'], 1),
    special: numberOr(obj['special'], 1),
    assist: numberOr(obj['assist'], 1),
    potential: boundedNumber(obj['potential'], 0, 6),
  })
}
