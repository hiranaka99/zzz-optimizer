// WARNING: Generated file, do not modify
export const buffs = {
  core_dazeInc_: {
    sheet: 'Pulchra',
    name: 'core_dazeInc_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dazeInc_',
      sheet: 'Pulchra',
      name: 'core_dazeInc_',
    },
  },
  ability_aftershock_dmg_: {
    sheet: 'Pulchra',
    name: 'ability_aftershock_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dmg_',
      sheet: 'Pulchra',
      damageType1: 'aftershock',
      name: 'ability_aftershock_dmg_',
    },
  },
  m1_crit_: {
    sheet: 'Pulchra',
    name: 'm1_crit_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'crit_',
      sheet: 'Pulchra',
      name: 'm1_crit_',
    },
  },
  m2_atk_: {
    sheet: 'Pulchra',
    name: 'm2_atk_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'atk_',
      sheet: 'Pulchra',
      name: 'm2_atk_',
    },
  },
  m6_special_dmg_: {
    sheet: 'Pulchra',
    name: 'm6_special_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dmg_',
      sheet: 'Pulchra',
      damageType1: 'special',
      name: 'm6_special_dmg_',
    },
  },
  m6_common_dmg_: {
    sheet: 'Pulchra',
    name: 'm6_common_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'common_dmg_',
      sheet: 'Pulchra',
      name: 'm6_common_dmg_',
    },
  },
} as const
export const conditionals = {
  binding_trap: { sheet: 'Pulchra', name: 'binding_trap', type: 'bool' },
  hunters_gait: { sheet: 'Pulchra', name: 'hunters_gait', type: 'bool' },
} as const
export const formulas = {
  standardDmgInst: {
    sheet: 'Pulchra',
    name: 'standardDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'Pulchra',
      attribute: 'physical',
      name: 'standardDmgInst',
    },
  },
  anomalyDmgInst: {
    sheet: 'Pulchra',
    name: 'anomalyDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Pulchra',
      attribute: 'physical',
      damageType1: 'anomaly',
      name: 'anomalyDmgInst',
    },
  },
  disorderDmgInst_physical: {
    sheet: 'Pulchra',
    name: 'disorderDmgInst_physical',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Pulchra',
      attribute: 'physical',
      damageType1: 'disorder',
      name: 'disorderDmgInst_physical',
    },
  },
  vortexDmgInst_physical: {
    sheet: 'Pulchra',
    name: 'vortexDmgInst_physical',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Pulchra',
      attribute: 'physical',
      damageType1: 'vortex',
      name: 'vortexDmgInst_physical',
    },
  },
  anomalyBuildupInst: {
    sheet: 'Pulchra',
    name: 'anomalyBuildupInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomBuildup',
      sheet: 'Pulchra',
      attribute: 'physical',
      name: 'anomalyBuildupInst',
    },
  },
  dazeInst: {
    sheet: 'Pulchra',
    name: 'dazeInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'dazeBuildup',
      sheet: 'Pulchra',
      attribute: 'physical',
      name: 'dazeInst',
    },
  },
} as const
