import { clamp } from '@genshin-optimizer/common/util'
import {
  allCharacterKeys,
  type CharacterKey,
  coreByLevel,
  type MilestoneKey,
  type SkillKey,
  skillByLevel,
  validateLevelMilestone,
} from '@genshin-optimizer/zzz/consts'
import { boundedNumber, isRecord, isUnknownKey } from './record'

export type ICharacter = Record<SkillKey, number> & {
  key: CharacterKey
  level: number
  promotion: MilestoneKey
  mindscape: number
  core: number
  potential: number
}

const characterKeys = new Set<unknown>(allCharacterKeys)

export function isUnknownStoredCharacter(obj: unknown): boolean {
  return isRecord(obj) && isUnknownKey(obj['key'], characterKeys)
}

function clampedNumber(value: unknown, min: number, max: number) {
  return typeof value === 'number' && Number.isFinite(value)
    ? clamp(value, min, max)
    : min
}

export function parseCharacter(obj: unknown): ICharacter | undefined {
  if (!isRecord(obj) || !characterKeys.has(obj['key'])) return undefined
  const { sanitizedLevel: level, milestone: promotion } =
    validateLevelMilestone(
      boundedNumber(obj['level'], 1, 60),
      boundedNumber(obj['promotion'], 0, 5) as MilestoneKey
    )
  const skillMax = skillByLevel(level)
  return {
    key: obj['key'] as CharacterKey,
    level,
    promotion,
    mindscape: boundedNumber(obj['mindscape'], 0, 6),
    core: clampedNumber(obj['core'], 0, coreByLevel(level)),
    dodge: clampedNumber(obj['dodge'], 1, skillMax),
    basic: clampedNumber(obj['basic'], 1, skillMax),
    chain: clampedNumber(obj['chain'], 1, skillMax),
    special: clampedNumber(obj['special'], 1, skillMax),
    assist: clampedNumber(obj['assist'], 1, skillMax),
    potential: boundedNumber(obj['potential'], 0, 6),
  }
}
