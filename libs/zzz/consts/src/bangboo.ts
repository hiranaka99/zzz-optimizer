import { isIn } from '@genshin-optimizer/common/util'

/** The Bangboo that raise the values of an Agent. */
export const allBangbooKeys = [
  'Snap',
  'Knightboo',
  'BiggestFan',
  'Sleepwalkerboo',
  'PomPom',
] as const
export type BangbooKey = (typeof allBangbooKeys)[number]
export const isBangbooKey = (key: unknown): key is BangbooKey =>
  isIn(allBangbooKeys, key)

export const allBangbooRarityKeys = ['S', 'A'] as const
export type BangbooRarityKey = (typeof allBangbooRarityKeys)[number]

/** What the player raises on a Bangboo, with the highest level of each. */
export const bangbooMaxLevels = {
  level: 60,
  activeSkill: 10,
  additionalAbility: 5,
} as const
export type BangbooLevelKey = keyof typeof bangbooMaxLevels
export const allBangbooLevelKeys = [
  'level',
  'activeSkill',
  'additionalAbility',
] as const satisfies readonly BangbooLevelKey[]
export type BangbooSkillKey = Exclude<BangbooLevelKey, 'level'>
