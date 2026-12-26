// WARNING: Generated file, do not modify
export const buffs = {
  stance_switch_impact_: {
    sheet: 'Caesar',
    name: 'stance_switch_impact_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'impact_',
      sheet: 'Caesar',
      name: 'stance_switch_impact_',
    },
  },
  ult_dazeInc_: {
    sheet: 'Caesar',
    name: 'ult_dazeInc_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dazeInc_',
      sheet: 'Caesar',
      damageType1: 'ult',
      name: 'ult_dazeInc_',
    },
  },
  core_atk: {
    sheet: 'Caesar',
    name: 'core_atk',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'atk',
      sheet: 'Caesar',
      name: 'core_atk',
    },
  },
  ability_common_dmg_: {
    sheet: 'Caesar',
    name: 'ability_common_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'common_dmg_',
      sheet: 'Caesar',
      name: 'ability_common_dmg_',
    },
  },
  m1_resRed_: {
    sheet: 'Caesar',
    name: 'm1_resRed_',
    tag: {
      et: 'display',
      qt: 'common',
      q: 'resRed_',
      sheet: 'Caesar',
      name: 'm1_resRed_',
    },
  },
  m2_enerGenRate_: {
    sheet: 'Caesar',
    name: 'm2_enerGenRate_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'enerGenRate_',
      sheet: 'Caesar',
      name: 'm2_enerGenRate_',
    },
  },
  m6_exSpecial_assistFollowup_crit_: {
    sheet: 'Caesar',
    name: 'm6_exSpecial_assistFollowup_crit_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'crit_',
      sheet: 'Caesar',
      name: 'm6_exSpecial_assistFollowup_crit_',
    },
  },
  m6_dmg_: {
    sheet: 'Caesar',
    name: 'm6_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'common_dmg_',
      sheet: 'Caesar',
      name: 'm6_dmg_',
    },
  },
  m6_crit_: {
    sheet: 'Caesar',
    name: 'm6_crit_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'crit_',
      sheet: 'Caesar',
      name: 'm6_crit_',
    },
  },
  m6_crit_dmg_: {
    sheet: 'Caesar',
    name: 'm6_crit_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'crit_dmg_',
      sheet: 'Caesar',
      name: 'm6_crit_dmg_',
    },
  },
} as const
export const conditionals = {
  ability_debuff: { sheet: 'Caesar', name: 'ability_debuff', type: 'bool' },
  can_defensive_assist: {
    sheet: 'Caesar',
    name: 'can_defensive_assist',
    type: 'bool',
  },
  enemy_shielded: { sheet: 'Caesar', name: 'enemy_shielded', type: 'bool' },
  exSpecial_assistFollowup_used: {
    sheet: 'Caesar',
    name: 'exSpecial_assistFollowup_used',
    type: 'bool',
  },
  radiant_aegis: { sheet: 'Caesar', name: 'radiant_aegis', type: 'bool' },
  stance_switch: { sheet: 'Caesar', name: 'stance_switch', type: 'bool' },
} as const
export const formulas = {
  standardDmgInst: {
    sheet: 'Caesar',
    name: 'standardDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'Caesar',
      attribute: 'physical',
      name: 'standardDmgInst',
    },
  },
  anomalyDmgInst: {
    sheet: 'Caesar',
    name: 'anomalyDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Caesar',
      attribute: 'physical',
      damageType1: 'anomaly',
      name: 'anomalyDmgInst',
    },
  },
  disorderDmgInst_physical: {
    sheet: 'Caesar',
    name: 'disorderDmgInst_physical',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Caesar',
      attribute: 'physical',
      damageType1: 'disorder',
      name: 'disorderDmgInst_physical',
    },
  },
  vortexDmgInst_physical: {
    sheet: 'Caesar',
    name: 'vortexDmgInst_physical',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Caesar',
      attribute: 'physical',
      damageType1: 'vortex',
      name: 'vortexDmgInst_physical',
    },
  },
  anomalyBuildupInst: {
    sheet: 'Caesar',
    name: 'anomalyBuildupInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomBuildup',
      sheet: 'Caesar',
      attribute: 'physical',
      name: 'anomalyBuildupInst',
    },
  },
  dazeInst: {
    sheet: 'Caesar',
    name: 'dazeInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'dazeBuildup',
      sheet: 'Caesar',
      attribute: 'physical',
      name: 'dazeInst',
    },
  },
  core_shield: {
    sheet: 'Caesar',
    name: 'core_shield',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'shield',
      sheet: 'Caesar',
      name: 'core_shield',
    },
  },
} as const
