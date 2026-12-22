import type {
  AttributeKey,
  BaseStatKey,
  CharacterKey,
  CharacterRarityKey,
  FactionKey,
  SkillKey,
  SpecialtyKey,
} from '@genshin-optimizer/zzz/consts'
import { char } from './allStat_gen.json'
import type { AllStats } from './allStats'

const characters = char as unknown as AllStats['char']

export type CharacterDatum = {
  id: string
  rarity: CharacterRarityKey
  attribute: AttributeKey
  specialty: SpecialtyKey
  faction: FactionKey
  stats: {
    atk_base: number
    atk_growth: number
    def_base: number
    def_growth: number
    hp_base: number
    hp_growth: number
    anomMas: number
    anomProf: number
    impact: number
    enerRegen: number
  }
  promotionStats: Array<{ hp: number; atk: number; def: number }>
  coreStats: Array<Partial<Record<BaseStatKey | 'hp_' | 'atk_', number>>>
  skillParams: Record<SkillKey, Record<string, SkillParam[]>>
  coreParams: number[][]
  abilityParams: number[]
  mindscapeParams: number[][]
  potentialParams: number[][]
}
/** Multipliers of one hit at Lv. 1, their growth per level, and its buildup. */
export type SkillHit = {
  DamagePercentage: number
  DamagePercentageGrowth: number
  StunRatio: number
  StunRatioGrowth: number
  AttributeInfliction: number
}
/**
 * One row of the in-game skill screen, with its `+`, `* N` and `/ N` applied.
 * A row that adds up several skills also has `parts`: one entry per skill, in
 * the order of the in-game expression, each with its own `* N` or `/ N`
 * applied. The row's values are the sum of its parts, so a buff that covers
 * only one part can be weighted with `partShare` in zzz-formula.
 *
 * If Potential Lv. 1 replaces the hit, the row holds the Lv. 1+ version and
 * `potential0` the Lv. 0 one. `skillHitBases` in zzz-formula picks by Potential.
 */
export type SkillParam = SkillHit & {
  parts?: SkillHit[]
  potential0?: SkillHit
}

export function getCharStat<K extends CharacterKey>(ck: K) {
  return characters[ck]
}
