import type { UISheet } from '@genshin-optimizer/game-opt/sheet-ui'
import { allSkillKeys } from '@genshin-optimizer/zzz/consts'

export const mindscapeLevels = {
  m1: 1,
  m2: 2,
  m3: 3,
  m4: 4,
  m5: 5,
  m6: 6,
} as const
export const allMindscapeSheetElementKeys = Object.keys(mindscapeLevels)

export const coreAndPotentialKeys = ['core', 'potential'] as const

export const allTalentSheetElementKey = [
  ...allSkillKeys,
  ...coreAndPotentialKeys,
  ...allMindscapeSheetElementKeys,
] as const
export type TalentSheetElementKey = (typeof allTalentSheetElementKey)[number]

export type CharUISheet = UISheet<TalentSheetElementKey>
