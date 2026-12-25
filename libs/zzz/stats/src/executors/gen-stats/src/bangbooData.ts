import { objMap, parseFloatBetter } from '@genshin-optimizer/common/util'
import type {
  BangbooKey,
  BangbooRarityKey,
  BangbooSkillKey,
} from '@genshin-optimizer/zzz/consts'
import { getBangbooDetailedJSONData } from '@genshin-optimizer/zzz/dm'

type SkillLevelData = { params: number[] }
export type BangbooDatum = { rarity: BangbooRarityKey } & Record<
  BangbooSkillKey,
  SkillLevelData[]
>

const number = String.raw`(\d+(?:\.\d+)?)`
// Each shape gives its numbers in the order of the text. The Bangboo's own
// damage is a reference and has none.
const paramShapes = {
  reference: /^\{Skill:\d+, Prop:\d+\}$/,
  percent: new RegExp(`^${number}%(?: HP)?$`),
  seconds: new RegExp(`^${number}s$`),
  number: new RegExp(`^${number}$`),
  byBangbooLevel: new RegExp(
    String.raw`^\[${number} \+ Bangboo Level × ${number}\]$`
  ),
}

function readParam(text: string) {
  for (const [shape, pattern] of Object.entries(paramShapes)) {
    const match = text.match(pattern)
    if (!match) continue
    const numbers = match
      .slice(1)
      .map((value) => (shape === 'percent' ? parseFloatBetter(value) : +value))
    return { shape, numbers }
  }
  // Sheets read the numbers by position, so a missed one would move the others.
  throw new Error(`Unknown Bangboo parameter: ${text}`)
}

/** The numbers that a skill lists for each of its levels. */
export function bangbooSkillParams(
  levels: readonly { param: string }[]
): SkillLevelData[] {
  const read = levels.map(({ param }) => param.split('|').map(readParam))
  const shapes = read.map((params) => params.map(({ shape }) => shape).join())
  if (new Set(shapes).size > 1)
    throw new Error(
      `Bangboo parameters differ between levels: ${shapes.join(' / ')}`
    )
  return read.map((params) => ({
    params: params.flatMap(({ numbers }) => numbers),
  }))
}

export function getBangboosData(): Record<BangbooKey, BangbooDatum> {
  return objMap(
    getBangbooDetailedJSONData(),
    ({ rarity, activeSkill, additionalAbility }) => ({
      rarity,
      activeSkill: bangbooSkillParams(activeSkill),
      additionalAbility: bangbooSkillParams(additionalAbility),
    })
  )
}
