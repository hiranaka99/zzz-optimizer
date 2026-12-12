import type {
  AttributeKey,
  BaseStatKey,
  CharacterKey,
  CharacterRarityKey,
  FactionKey,
  SkillKey,
  SpecialtyKey,
} from '@genshin-optimizer/zzz/consts'
import { allStats } from './allStats'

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
export type SkillParam = {
  DamagePercentage: number
  DamagePercentageGrowth: number
  StunRatio: number
  StunRatioGrowth: number
  AttributeInfliction: number
}

export function getCharStat<K extends CharacterKey>(ck: K) {
  return allStats.char[ck]
}
