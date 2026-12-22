import type { CharacterData } from './character'
import { filterUnbuffedKits } from './character'

type SkillAbility =
  CharacterData['skills'][keyof CharacterData['skills']]['Description'][number]
export type SkillDisplayRow = NonNullable<SkillAbility['Param']>[number]

// A skill's DMG (1001) or Daze (1002) Multiplier, e.g. `{Skill:1311006, Prop:1001} * 4`.
const hitMultiplier = /\{\s*Skill:\s*\d+\s*,\s*Prop:\s*100[12]\s*\}/

/**
 * The rows of an ability's in-game display table that are hits, in display order.
 * Costs, durations and buffs show a constant or a `{CAL:...}` formula instead of a
 * skill's multiplier.
 */
export function getHitRows({ Param }: SkillAbility): SkillDisplayRow[] {
  return (Param ?? [])
    .filter(filterUnbuffedKits)
    .filter(({ Desc }) => hitMultiplier.test(Desc))
}
