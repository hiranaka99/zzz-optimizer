import { objMap } from '@genshin-optimizer/common/util'
import type {
  BangbooKey,
  BangbooRarityKey,
  BangbooSkillKey,
} from '@genshin-optimizer/zzz/consts'
import { getBangbooDetailedJSONData } from '@genshin-optimizer/zzz/dm'
import { extractParamsFromString } from './util'

type SkillLevelData = { params: number[] }
export type BangbooDatum = { rarity: BangbooRarityKey } & Record<
  BangbooSkillKey,
  SkillLevelData[]
>

/** The numbers that a skill lists for a level. The Bangboo's own damage is
 * listed as a reference, like `{Skill:5401502, Prop:1001}`, and left out. */
const skillParams = ({ param }: { param: string }): SkillLevelData => ({
  params: extractParamsFromString(param.replace(/\{.*?\}/g, '')),
})

export function getBangboosData(): Record<BangbooKey, BangbooDatum> {
  return objMap(
    getBangbooDetailedJSONData(),
    ({ rarity, activeSkill, additionalAbility }) => ({
      rarity,
      activeSkill: activeSkill.map(skillParams),
      additionalAbility: additionalAbility.map(skillParams),
    })
  )
}
