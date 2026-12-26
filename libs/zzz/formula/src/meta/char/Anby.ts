// WARNING: Generated file, do not modify
export const buffs = {
  core_after3rdBasic_dazeInc_: {
    sheet: 'Anby',
    name: 'core_after3rdBasic_dazeInc_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dazeInc_',
      sheet: 'Anby',
      name: 'core_after3rdBasic_dazeInc_',
    },
  },
  m1_after4thHit_enerGenRate_: {
    sheet: 'Anby',
    name: 'm1_after4thHit_enerGenRate_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'enerGenRate_',
      sheet: 'Anby',
      name: 'm1_after4thHit_enerGenRate_',
    },
  },
  m2_stunned_basic_dmg_: {
    sheet: 'Anby',
    name: 'm2_stunned_basic_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dmg_',
      sheet: 'Anby',
      damageType1: 'basic',
      name: 'm2_stunned_basic_dmg_',
    },
  },
  m2_unstunned_ex_dazeInc_: {
    sheet: 'Anby',
    name: 'm2_unstunned_ex_dazeInc_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dazeInc_',
      sheet: 'Anby',
      damageType1: 'exSpecial',
      name: 'm2_unstunned_ex_dazeInc_',
    },
  },
  m6_charge_basic_dmg_: {
    sheet: 'Anby',
    name: 'm6_charge_basic_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dmg_',
      sheet: 'Anby',
      damageType1: 'basic',
      name: 'm6_charge_basic_dmg_',
    },
  },
  m6_charge_dash_dmg_: {
    sheet: 'Anby',
    name: 'm6_charge_dash_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dmg_',
      sheet: 'Anby',
      damageType1: 'dash',
      name: 'm6_charge_dash_dmg_',
    },
  },
} as const
export const conditionals = {
  core_after3rdBasic: {
    sheet: 'Anby',
    name: 'core_after3rdBasic',
    type: 'bool',
  },
  m1After4thBasicHit: {
    sheet: 'Anby',
    name: 'm1After4thBasicHit',
    type: 'bool',
  },
  m6ChargeConsumed: { sheet: 'Anby', name: 'm6ChargeConsumed', type: 'bool' },
} as const
export const formulas = {
  standardDmgInst: {
    sheet: 'Anby',
    name: 'standardDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'Anby',
      attribute: 'electric',
      name: 'standardDmgInst',
    },
  },
  anomalyDmgInst: {
    sheet: 'Anby',
    name: 'anomalyDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Anby',
      attribute: 'electric',
      damageType1: 'anomaly',
      name: 'anomalyDmgInst',
    },
  },
  disorderDmgInst_electric: {
    sheet: 'Anby',
    name: 'disorderDmgInst_electric',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Anby',
      attribute: 'electric',
      damageType1: 'disorder',
      name: 'disorderDmgInst_electric',
    },
  },
  vortexDmgInst_electric: {
    sheet: 'Anby',
    name: 'vortexDmgInst_electric',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Anby',
      attribute: 'electric',
      damageType1: 'vortex',
      name: 'vortexDmgInst_electric',
    },
  },
  anomalyBuildupInst: {
    sheet: 'Anby',
    name: 'anomalyBuildupInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomBuildup',
      sheet: 'Anby',
      attribute: 'electric',
      name: 'anomalyBuildupInst',
    },
  },
  dazeInst: {
    sheet: 'Anby',
    name: 'dazeInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'dazeBuildup',
      sheet: 'Anby',
      attribute: 'electric',
      name: 'dazeInst',
    },
  },
} as const
