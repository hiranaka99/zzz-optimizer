// WARNING: Generated file, do not modify
export const buffs = {
  core_atk: {
    sheet: 'Ben',
    name: 'core_atk',
    tag: {
      et: 'display',
      qt: 'initial',
      q: 'atk',
      sheet: 'Ben',
      name: 'core_atk',
    },
  },
  ability_crit_: {
    sheet: 'Ben',
    name: 'ability_crit_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'crit_',
      sheet: 'Ben',
      name: 'ability_crit_',
    },
  },
  m1_dmg_red_: {
    sheet: 'Ben',
    name: 'm1_dmg_red_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dmg_red_',
      sheet: 'Ben',
      name: 'm1_dmg_red_',
    },
  },
  m2_blockCounter_flat_dmg: {
    sheet: 'Ben',
    name: 'm2_blockCounter_flat_dmg',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'flat_dmg',
      sheet: 'Ben',
      name: 'm2_blockCounter_flat_dmg',
    },
  },
  m4_dmg_: {
    sheet: 'Ben',
    name: 'm4_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'common_dmg_',
      sheet: 'Ben',
      name: 'm4_dmg_',
    },
  },
  m6_basic_dazeInc_: {
    sheet: 'Ben',
    name: 'm6_basic_dazeInc_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dazeInc_',
      sheet: 'Ben',
      damageType1: 'basic',
      name: 'm6_basic_dazeInc_',
    },
  },
  m6_dash_dazeInc_: {
    sheet: 'Ben',
    name: 'm6_dash_dazeInc_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dazeInc_',
      sheet: 'Ben',
      damageType1: 'dash',
      name: 'm6_dash_dazeInc_',
    },
  },
  m6_dodgeCounter_dazeInc_: {
    sheet: 'Ben',
    name: 'm6_dodgeCounter_dazeInc_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dazeInc_',
      sheet: 'Ben',
      damageType1: 'dodgeCounter',
      name: 'm6_dodgeCounter_dazeInc_',
    },
  },
} as const
export const conditionals = {
  attackLaunched: { sheet: 'Ben', name: 'attackLaunched', type: 'bool' },
  enemyBlocked: { sheet: 'Ben', name: 'enemyBlocked', type: 'bool' },
  shieldOn: { sheet: 'Ben', name: 'shieldOn', type: 'bool' },
} as const
export const formulas = {
  standardDmgInst: {
    sheet: 'Ben',
    name: 'standardDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'Ben',
      attribute: 'fire',
      name: 'standardDmgInst',
    },
  },
  anomalyDmgInst: {
    sheet: 'Ben',
    name: 'anomalyDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Ben',
      attribute: 'fire',
      damageType1: 'anomaly',
      name: 'anomalyDmgInst',
    },
  },
  disorderDmgInst_fire: {
    sheet: 'Ben',
    name: 'disorderDmgInst_fire',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Ben',
      attribute: 'fire',
      damageType1: 'disorder',
      name: 'disorderDmgInst_fire',
    },
  },
  vortexDmgInst_fire: {
    sheet: 'Ben',
    name: 'vortexDmgInst_fire',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Ben',
      attribute: 'fire',
      damageType1: 'vortex',
      name: 'vortexDmgInst_fire',
    },
  },
  anomalyBuildupInst: {
    sheet: 'Ben',
    name: 'anomalyBuildupInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomBuildup',
      sheet: 'Ben',
      attribute: 'fire',
      name: 'anomalyBuildupInst',
    },
  },
  dazeInst: {
    sheet: 'Ben',
    name: 'dazeInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'dazeBuildup',
      sheet: 'Ben',
      attribute: 'fire',
      name: 'dazeInst',
    },
  },
  special_shield: {
    sheet: 'Ben',
    name: 'special_shield',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'shield',
      sheet: 'Ben',
      name: 'special_shield',
    },
  },
  core_shield: {
    sheet: 'Ben',
    name: 'core_shield',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'shield',
      sheet: 'Ben',
      name: 'core_shield',
    },
  },
} as const
