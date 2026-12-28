import type { DamageType, Tag } from '@genshin-optimizer/zzz/formula'
import { isDmgQ } from '@genshin-optimizer/zzz/formula'

export function getDmgType({ q, damageType1, damageType2 }: Tag) {
  if (!isDmgQ(q)) return []
  const types: DamageType[] = []
  if (damageType1) types.push(damageType1)
  if (damageType2) types.push(damageType2)
  return types
}

// TODO: translation
export const damageTypeKeysMap: Record<DamageType, string> = {
  basic: 'Basic',
  dash: 'Dash',
  dodgeCounter: 'Dodge Counter',
  special: 'Special',
  exSpecial: 'EX Special',
  chain: 'Chain',
  ult: 'Ultimate',
  entrySkill: 'Entry Skill',
  quickAssist: 'Quick Assist',
  defensiveAssist: 'Defensive Assist',
  evasiveAssist: 'Evasive Assist',
  counterAssist: 'Counter Assist',
  assistFollowUp: 'Assist Follow Up',
  anomaly: 'Anomaly',
  disorder: 'Disorder',
  aftershock: 'Aftershock',
  elemental: 'Elemental',
  sheer: 'Sheer',
  abloom: 'Abloom',
  vortex: 'Vortex',
  sharp: 'Sharp',
  maim: 'Maim',
}
