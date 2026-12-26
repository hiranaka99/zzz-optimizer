// WARNING: Generated file, do not modify
export const buffs = {
  core_piledriver_dmg_: {
    sheet: 'Anton',
    name: 'core_piledriver_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'common_dmg_',
      sheet: 'Anton',
      name: 'core_piledriver_dmg_',
    },
  },
  core_drill_dmg_: {
    sheet: 'Anton',
    name: 'core_drill_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'common_dmg_',
      sheet: 'Anton',
      name: 'core_drill_dmg_',
    },
  },
  m4_crit_: {
    sheet: 'Anton',
    name: 'm4_crit_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'crit_',
      sheet: 'Anton',
      name: 'm4_crit_',
    },
  },
  m6_dmg_: {
    sheet: 'Anton',
    name: 'm6_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'common_dmg_',
      sheet: 'Anton',
      name: 'm6_dmg_',
    },
  },
} as const
export const conditionals = {
  burst_mode: { sheet: 'Anton', name: 'burst_mode', type: 'bool' },
  chain_ult_used: { sheet: 'Anton', name: 'chain_ult_used', type: 'bool' },
  piledriver_crits: {
    sheet: 'Anton',
    name: 'piledriver_crits',
    type: 'num',
    int_only: true,
    min: 0,
    max: 6,
  },
  shockSource: {
    sheet: 'Anton',
    name: 'shockSource',
    type: 'num',
    int_only: true,
    min: 0,
  },
} as const
export const formulas = {
  standardDmgInst: {
    sheet: 'Anton',
    name: 'standardDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'Anton',
      attribute: 'electric',
      name: 'standardDmgInst',
    },
  },
  catsGaze: {
    sheet: 'Anton',
    name: 'catsGaze',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'Anton',
      attribute: 'electric',
      name: 'catsGaze',
    },
  },
  anomalyDmgInst: {
    sheet: 'Anton',
    name: 'anomalyDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Anton',
      attribute: 'electric',
      damageType1: 'anomaly',
      name: 'anomalyDmgInst',
    },
  },
  disorderDmgInst_electric: {
    sheet: 'Anton',
    name: 'disorderDmgInst_electric',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Anton',
      attribute: 'electric',
      damageType1: 'disorder',
      name: 'disorderDmgInst_electric',
    },
  },
  vortexDmgInst_electric: {
    sheet: 'Anton',
    name: 'vortexDmgInst_electric',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Anton',
      attribute: 'electric',
      damageType1: 'vortex',
      name: 'vortexDmgInst_electric',
    },
  },
  anomalyBuildupInst: {
    sheet: 'Anton',
    name: 'anomalyBuildupInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomBuildup',
      sheet: 'Anton',
      attribute: 'electric',
      name: 'anomalyBuildupInst',
    },
  },
  dazeInst: {
    sheet: 'Anton',
    name: 'dazeInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'dazeBuildup',
      sheet: 'Anton',
      attribute: 'electric',
      name: 'dazeInst',
    },
  },
  ability_shock_dmg: {
    sheet: 'Anton',
    name: 'ability_shock_dmg',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'derivedDmg',
      sheet: 'Anton',
      attribute: 'electric',
      damageType1: 'anomaly',
      name: 'ability_shock_dmg',
    },
  },
  m2_shield: {
    sheet: 'Anton',
    name: 'm2_shield',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'shield',
      sheet: 'Anton',
      name: 'm2_shield',
    },
  },
} as const
