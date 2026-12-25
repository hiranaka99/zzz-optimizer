import type {
  BangbooKey,
  BangbooRarityKey,
  BangbooSkillKey,
} from '@genshin-optimizer/zzz/consts'
import { cached, readHakushinJSON } from '../../util'
import { BangbooIdMap, bangbooRarityMap } from './consts'

type SkillRaw = {
  Level: Record<string, { Name: string; Desc: string; Param: string }>
}
type BangbooRawData = {
  Name: string
  Desc: string
  Rarity: number
  Icon: string
  /** A: Active Skill, B: Additional Ability, C: Chain Attack */
  Skill: Record<'A' | 'B' | 'C', SkillRaw>
}
/** One skill at each of its levels, from level 1. */
type SkillData = { name: string; desc: string; param: string }[]
export type BangbooData = {
  name: string
  desc: string
  rarity: BangbooRarityKey
  icon: string
} & Record<BangbooSkillKey, SkillData>

const skillLevels = ({ Level }: SkillRaw): SkillData =>
  Object.values(Level).map(({ Name, Desc, Param }) => ({
    name: Name,
    desc: Desc,
    param: Param,
  }))

export const getBangbooDetailedJSONData = cached(
  () =>
    Object.fromEntries(
      Object.entries(BangbooIdMap).map(([id, key]) => {
        const raw = JSON.parse(
          readHakushinJSON(`bangboo/${id}.json`)
        ) as BangbooRawData
        const data: BangbooData = {
          name: raw.Name,
          desc: raw.Desc,
          rarity: bangbooRarityMap[raw.Rarity],
          icon: raw.Icon,
          activeSkill: skillLevels(raw.Skill.A),
          additionalAbility: skillLevels(raw.Skill.B),
        }
        return [key, data] as const
      })
    ) as Record<BangbooKey, BangbooData>
)
