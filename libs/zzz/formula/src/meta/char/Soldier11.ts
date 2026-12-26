// WARNING: Generated file, do not modify
export const buffs = {
  core_common_dmg_: {
    sheet: 'Soldier11',
    name: 'core_common_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'common_dmg_',
      sheet: 'Soldier11',
      name: 'core_common_dmg_',
    },
  },
  ability_fire_dmg_: {
    sheet: 'Soldier11',
    name: 'ability_fire_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dmg_',
      sheet: 'Soldier11',
      attribute: 'fire',
      name: 'ability_fire_dmg_',
    },
  },
  ability_crit_dmg_: {
    sheet: 'Soldier11',
    name: 'ability_crit_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'crit_dmg_',
      sheet: 'Soldier11',
      name: 'ability_crit_dmg_',
    },
  },
  m2_common_dmg_: {
    sheet: 'Soldier11',
    name: 'm2_common_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'common_dmg_',
      sheet: 'Soldier11',
      name: 'm2_common_dmg_',
    },
  },
  m4_dmg_red_: {
    sheet: 'Soldier11',
    name: 'm4_dmg_red_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dmg_red_',
      sheet: 'Soldier11',
      name: 'm4_dmg_red_',
    },
  },
  m6_fire_resIgn_: {
    sheet: 'Soldier11',
    name: 'm6_fire_resIgn_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'resIgn_',
      sheet: 'Soldier11',
      attribute: 'fire',
      name: 'm6_fire_resIgn_',
    },
  },
} as const
export const conditionals = {
  charge_consumed: {
    sheet: 'Soldier11',
    name: 'charge_consumed',
    type: 'bool',
  },
  fireSuppression_4th_hit: {
    sheet: 'Soldier11',
    name: 'fireSuppression_4th_hit',
    type: 'bool',
  },
  fireSuppression_triggered: {
    sheet: 'Soldier11',
    name: 'fireSuppression_triggered',
    type: 'bool',
  },
  m2_stacks: {
    sheet: 'Soldier11',
    name: 'm2_stacks',
    type: 'num',
    int_only: true,
    min: 0,
    max: 12,
  },
} as const
export const formulas = {
  standardDmgInst: {
    sheet: 'Soldier11',
    name: 'standardDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'Soldier11',
      attribute: 'fire',
      name: 'standardDmgInst',
    },
  },
  catsGaze: {
    sheet: 'Soldier11',
    name: 'catsGaze',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'Soldier11',
      attribute: 'fire',
      name: 'catsGaze',
    },
  },
  anomalyDmgInst: {
    sheet: 'Soldier11',
    name: 'anomalyDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Soldier11',
      attribute: 'fire',
      damageType1: 'anomaly',
      name: 'anomalyDmgInst',
    },
  },
  disorderDmgInst_fire: {
    sheet: 'Soldier11',
    name: 'disorderDmgInst_fire',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Soldier11',
      attribute: 'fire',
      damageType1: 'disorder',
      name: 'disorderDmgInst_fire',
    },
  },
  vortexDmgInst_fire: {
    sheet: 'Soldier11',
    name: 'vortexDmgInst_fire',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Soldier11',
      attribute: 'fire',
      damageType1: 'vortex',
      name: 'vortexDmgInst_fire',
    },
  },
  anomalyBuildupInst: {
    sheet: 'Soldier11',
    name: 'anomalyBuildupInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomBuildup',
      sheet: 'Soldier11',
      attribute: 'fire',
      name: 'anomalyBuildupInst',
    },
  },
  dazeInst: {
    sheet: 'Soldier11',
    name: 'dazeInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'dazeBuildup',
      sheet: 'Soldier11',
      attribute: 'fire',
      name: 'dazeInst',
    },
  },
} as const
