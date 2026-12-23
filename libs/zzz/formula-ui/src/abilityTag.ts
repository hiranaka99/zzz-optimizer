import { isSkillKey, type SkillKey } from '@genshin-optimizer/zzz/consts'
import {
  abilityBaseName,
  parseAbilityHitFromName,
  type Tag,
} from '@genshin-optimizer/zzz/formula'

export { abilityBaseName, parseAbilityHitFromName }

export function skillFromTag(tag: Tag): SkillKey | undefined {
  const skillType = tag.skillType1
  if (!skillType?.endsWith('Skill')) return undefined

  const skill = skillType.slice(0, -'Skill'.length)
  return isSkillKey(skill) ? skill : undefined
}

/**
 * The generated ability a hit belongs to. A hit that a sheet adds itself, such
 * as Evelyn's `m6_follow_up_dmg_`, can have a skill type for its bonuses, but no
 * generated name: its title is the one that its sheet gives it. Generated keys
 * are the in-game skill names in PascalCase, and added hits start in lower case.
 */
export function parseAbilityFromTag(
  tag: Tag
): { skill: SkillKey; abilityKey: string; hitIndex?: string } | undefined {
  const skill = skillFromTag(tag)
  if (!skill || !tag.name) return undefined

  const { abilityKey, hitIndex } = parseAbilityHitFromName(
    abilityBaseName(tag.name)
  )
  if (!/^[A-Z]/.test(abilityKey)) return undefined
  return { skill, abilityKey, hitIndex }
}

export function isAbilityFormulaTag(tag: Tag): boolean {
  return !!parseAbilityFromTag(tag)
}
