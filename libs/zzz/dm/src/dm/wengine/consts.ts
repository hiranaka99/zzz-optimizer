import type { WengineRarityKey } from '@genshin-optimizer/zzz/consts'

export const wengineRarityMap: Record<number, WengineRarityKey> = {
  2: 'B',
  3: 'A',
  4: 'S',
} as const

export const subStatMap = {
  Impact: 'impact_',
  'Percent DEF': 'def_',
  'Percent HP': 'hp_',
  'Percent ATK': 'atk_',
  'CRIT Rate': 'crit_',
  'CRIT DMG': 'crit_dmg_',
  'Energy Regen': 'enerRegen_',
  'Anomaly Proficiency': 'anomProf',
  'Anomaly Mastery': 'anomMas_',
  'PEN Ratio': 'pen_',
} as const

export const baseStatMap = {
  'Base ATK': 'atk',
  'Base DEF': 'def',
} as const
