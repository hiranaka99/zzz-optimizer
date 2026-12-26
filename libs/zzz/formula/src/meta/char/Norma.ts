// WARNING: Generated file, do not modify
export const buffs = {
  core_crit_dmg_: {
    sheet: 'Norma',
    name: 'core_crit_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'crit_dmg_',
      sheet: 'Norma',
      name: 'core_crit_dmg_',
    },
  },
  core_dazeInc_: {
    sheet: 'Norma',
    name: 'core_dazeInc_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dazeInc_',
      sheet: 'Norma',
      name: 'core_dazeInc_',
    },
  },
  core_atk: {
    sheet: 'Norma',
    name: 'core_atk',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'atk',
      sheet: 'Norma',
      name: 'core_atk',
    },
  },
  m1_resRed_: {
    sheet: 'Norma',
    name: 'm1_resRed_',
    tag: {
      et: 'display',
      qt: 'common',
      q: 'resRed_',
      sheet: 'Norma',
      name: 'm1_resRed_',
    },
  },
  m6_ap_dazeInc_: {
    sheet: 'Norma',
    name: 'm6_ap_dazeInc_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dazeInc_',
      sheet: 'Norma',
      name: 'm6_ap_dazeInc_',
    },
  },
  m6_he_dmg_: {
    sheet: 'Norma',
    name: 'm6_he_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'common_dmg_',
      sheet: 'Norma',
      name: 'm6_he_dmg_',
    },
  },
  ability_stun_: {
    sheet: 'Norma',
    name: 'ability_stun_',
    tag: {
      et: 'display',
      qt: 'common',
      q: 'stun_',
      sheet: 'Norma',
      name: 'ability_stun_',
    },
  },
  ability_atk: {
    sheet: 'Norma',
    name: 'ability_atk',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'atk',
      sheet: 'Norma',
      name: 'ability_atk',
    },
  },
  ability_common_dmg_: {
    sheet: 'Norma',
    name: 'ability_common_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'common_dmg_',
      sheet: 'Norma',
      name: 'ability_common_dmg_',
    },
  },
} as const
export const conditionals = {
  enNahBarrage: { sheet: 'Norma', name: 'enNahBarrage', type: 'bool' },
  techDivide: {
    sheet: 'Norma',
    name: 'techDivide',
    type: 'num',
    int_only: true,
    min: 0,
    max: 10,
  },
  warheadHit: { sheet: 'Norma', name: 'warheadHit', type: 'bool' },
} as const
export const formulas = {
  standardDmgInst: {
    sheet: 'Norma',
    name: 'standardDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'Norma',
      attribute: 'fire',
      name: 'standardDmgInst',
    },
  },
  anomalyDmgInst: {
    sheet: 'Norma',
    name: 'anomalyDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Norma',
      attribute: 'fire',
      damageType1: 'anomaly',
      name: 'anomalyDmgInst',
    },
  },
  disorderDmgInst_fire: {
    sheet: 'Norma',
    name: 'disorderDmgInst_fire',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Norma',
      attribute: 'fire',
      damageType1: 'disorder',
      name: 'disorderDmgInst_fire',
    },
  },
  vortexDmgInst_fire: {
    sheet: 'Norma',
    name: 'vortexDmgInst_fire',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Norma',
      attribute: 'fire',
      damageType1: 'vortex',
      name: 'vortexDmgInst_fire',
    },
  },
  anomalyBuildupInst: {
    sheet: 'Norma',
    name: 'anomalyBuildupInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomBuildup',
      sheet: 'Norma',
      attribute: 'fire',
      name: 'anomalyBuildupInst',
    },
  },
  dazeInst: {
    sheet: 'Norma',
    name: 'dazeInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'dazeBuildup',
      sheet: 'Norma',
      attribute: 'fire',
      name: 'dazeInst',
    },
  },
  m6_dmg: {
    sheet: 'Norma',
    name: 'm6_dmg',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'Norma',
      attribute: 'fire',
      damageType1: 'ult',
      name: 'm6_dmg',
    },
  },
} as const
