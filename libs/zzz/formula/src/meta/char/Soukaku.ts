// WARNING: Generated file, do not modify
export const buffs = {
  ult_crit_: {
    sheet: 'Soukaku',
    name: 'ult_crit_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'crit_',
      sheet: 'Soukaku',
      name: 'ult_crit_',
    },
  },
  core_atk: {
    sheet: 'Soukaku',
    name: 'core_atk',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'atk',
      sheet: 'Soukaku',
      name: 'core_atk',
    },
  },
  ability_ice_dmg_: {
    sheet: 'Soukaku',
    name: 'ability_ice_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dmg_',
      sheet: 'Soukaku',
      attribute: 'ice',
      name: 'ability_ice_dmg_',
    },
  },
  m4_ice_resRed_: {
    sheet: 'Soukaku',
    name: 'm4_ice_resRed_',
    tag: {
      et: 'display',
      qt: 'common',
      q: 'resRed_',
      sheet: 'Soukaku',
      attribute: 'ice',
      name: 'm4_ice_resRed_',
    },
  },
  m6_common_dmg_: {
    sheet: 'Soukaku',
    name: 'm6_common_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'common_dmg_',
      sheet: 'Soukaku',
      name: 'm6_common_dmg_',
    },
  },
} as const
export const conditionals = {
  flyTheFlag: { sheet: 'Soukaku', name: 'flyTheFlag', type: 'bool' },
  flyTheFlagHit: { sheet: 'Soukaku', name: 'flyTheFlagHit', type: 'bool' },
  frostedBanner: { sheet: 'Soukaku', name: 'frostedBanner', type: 'bool' },
  masked: { sheet: 'Soukaku', name: 'masked', type: 'bool' },
  vortexConsumed: { sheet: 'Soukaku', name: 'vortexConsumed', type: 'bool' },
} as const
export const formulas = {
  standardDmgInst: {
    sheet: 'Soukaku',
    name: 'standardDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'Soukaku',
      attribute: 'ice',
      name: 'standardDmgInst',
    },
  },
  anomalyDmgInst: {
    sheet: 'Soukaku',
    name: 'anomalyDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Soukaku',
      attribute: 'ice',
      damageType1: 'anomaly',
      name: 'anomalyDmgInst',
    },
  },
  disorderDmgInst_ice: {
    sheet: 'Soukaku',
    name: 'disorderDmgInst_ice',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Soukaku',
      attribute: 'ice',
      damageType1: 'disorder',
      name: 'disorderDmgInst_ice',
    },
  },
  vortexDmgInst_ice: {
    sheet: 'Soukaku',
    name: 'vortexDmgInst_ice',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Soukaku',
      attribute: 'ice',
      damageType1: 'vortex',
      name: 'vortexDmgInst_ice',
    },
  },
  anomalyBuildupInst: {
    sheet: 'Soukaku',
    name: 'anomalyBuildupInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomBuildup',
      sheet: 'Soukaku',
      attribute: 'ice',
      name: 'anomalyBuildupInst',
    },
  },
  dazeInst: {
    sheet: 'Soukaku',
    name: 'dazeInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'dazeBuildup',
      sheet: 'Soukaku',
      attribute: 'ice',
      name: 'dazeInst',
    },
  },
} as const
