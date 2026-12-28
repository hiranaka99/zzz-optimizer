import type {
  AttributeKey,
  CharacterRarityKey,
  DiscMainStatKey,
  FactionKey,
  SkillKey,
  SpecialtyKey,
  StatKey,
} from '@genshin-optimizer/zzz/consts'

export const attributeMap: Record<number, AttributeKey> = {
  200: 'physical',
  201: 'fire',
  202: 'ice',
  203: 'electric',
  205: 'ether',
  204: 'wind',
  300: 'lumiflux',
} as const
export const specialtyMap: Record<number, SpecialtyKey> = {
  1: 'attack',
  2: 'stun',
  3: 'anomaly',
  4: 'support',
  5: 'defense',
  6: 'rupture',
  7: 'armorer',
} as const
export const factionMap: Record<number, FactionKey> = {
  0: 'RandomPlay',
  1: 'CunningHares',
  2: 'VictoriaHousekeepingCo',
  3: 'BelebogHeavyIndustries',
  4: 'SonsOfCalydon',
  5: 'NewEriduDefenseForce',
  6: 'HollowSpecialOoperationsSection6',
  7: 'CriminalInvestigationSpecialResponseTeam',
  8: 'StarsOfLyra',
  9: 'Mockingbird',
  10: 'YunkuiSummit',
  11: 'SpookShack',
  12: 'KrampusComplianceAuthority',
  13: 'AngelsOfDelusion',
  15: 'Phaethon',
  16: 'RoscaeliferExternalStrategyDepartment',
  17: 'CovenantOfDayat',
  18: 'UnknownRealm',
}

export const characterRarityMap: Record<number, CharacterRarityKey> = {
  3: 'A',
  4: 'S',
} as const

export const coreStatMap: Record<string, StatKey> = {
  'Base ATK': 'atk',
  ATK: 'atk',
  Impact: 'impact',
  'CRIT Rate': 'crit_',
  'CRIT DMG': 'crit_dmg_',
  'Base Energy Regen': 'enerRegen',
  'Anomaly Proficiency': 'anomProf',
  'Anomaly Mastery': 'anomMas',
  'PEN Ratio': 'pen_',
  HP: 'hp',
} as const

/** The game's property IDs of the main stats in disc slots 4 to 6. */
export const discMainStatIdMap: Record<number, DiscMainStatKey> = {
  11102: 'hp_',
  12102: 'atk_',
  12202: 'impact_',
  13102: 'def_',
  20103: 'crit_',
  21103: 'crit_dmg_',
  23103: 'pen_',
  30502: 'enerRegen_',
  31203: 'anomProf',
  31402: 'anomMas_',
  31503: 'physical_dmg_',
  31603: 'fire_dmg_',
  31703: 'ice_dmg_',
  31803: 'electric_dmg_',
  31903: 'ether_dmg_',
  32303: 'wind_dmg_',
} as const

export type HakushinSkillKey =
  | 'Basic'
  | 'Dodge'
  | 'Special'
  | 'Chain'
  | 'Assist'
export const hakushinSkillMap: Record<HakushinSkillKey, SkillKey> = {
  Basic: 'basic',
  Dodge: 'dodge',
  Special: 'special',
  Chain: 'chain',
  Assist: 'assist',
}
