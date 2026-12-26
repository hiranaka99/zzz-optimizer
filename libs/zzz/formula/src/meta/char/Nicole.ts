// WARNING: Generated file, do not modify
export const buffs = {
  core_defRed_: {
    sheet: 'Nicole',
    name: 'core_defRed_',
    tag: {
      et: 'display',
      qt: 'common',
      q: 'defRed_',
      sheet: 'Nicole',
      name: 'core_defRed_',
    },
  },
  ability_ether_dmg_: {
    sheet: 'Nicole',
    name: 'ability_ether_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dmg_',
      sheet: 'Nicole',
      attribute: 'ether',
      name: 'ability_ether_dmg_',
    },
  },
  m1_exSpecial_dmg_: {
    sheet: 'Nicole',
    name: 'm1_exSpecial_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dmg_',
      sheet: 'Nicole',
      damageType1: 'exSpecial',
      name: 'm1_exSpecial_dmg_',
    },
  },
  m1_exSpecial_anomBuildup_: {
    sheet: 'Nicole',
    name: 'm1_exSpecial_anomBuildup_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'anomBuildup_',
      sheet: 'Nicole',
      damageType1: 'exSpecial',
      name: 'm1_exSpecial_anomBuildup_',
    },
  },
  m6_crit_: {
    sheet: 'Nicole',
    name: 'm6_crit_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'crit_',
      sheet: 'Nicole',
      name: 'm6_crit_',
    },
  },
} as const
export const conditionals = {
  bulletsOrFieldHit: {
    sheet: 'Nicole',
    name: 'bulletsOrFieldHit',
    type: 'bool',
  },
  fieldHitsEnemy: {
    sheet: 'Nicole',
    name: 'fieldHitsEnemy',
    type: 'num',
    int_only: true,
    min: 0,
    max: 10,
  },
} as const
export const formulas = {
  standardDmgInst: {
    sheet: 'Nicole',
    name: 'standardDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'Nicole',
      attribute: 'ether',
      name: 'standardDmgInst',
    },
  },
  anomalyDmgInst: {
    sheet: 'Nicole',
    name: 'anomalyDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Nicole',
      attribute: 'ether',
      damageType1: 'anomaly',
      name: 'anomalyDmgInst',
    },
  },
  disorderDmgInst_ether: {
    sheet: 'Nicole',
    name: 'disorderDmgInst_ether',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Nicole',
      attribute: 'ether',
      damageType1: 'disorder',
      name: 'disorderDmgInst_ether',
    },
  },
  vortexDmgInst_ether: {
    sheet: 'Nicole',
    name: 'vortexDmgInst_ether',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Nicole',
      attribute: 'ether',
      damageType1: 'vortex',
      name: 'vortexDmgInst_ether',
    },
  },
  anomalyBuildupInst: {
    sheet: 'Nicole',
    name: 'anomalyBuildupInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomBuildup',
      sheet: 'Nicole',
      attribute: 'ether',
      name: 'anomalyBuildupInst',
    },
  },
  dazeInst: {
    sheet: 'Nicole',
    name: 'dazeInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'dazeBuildup',
      sheet: 'Nicole',
      attribute: 'ether',
      name: 'dazeInst',
    },
  },
} as const
