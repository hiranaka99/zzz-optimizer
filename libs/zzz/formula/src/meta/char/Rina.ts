// WARNING: Generated file, do not modify
export const buffs = {
  core_pen_: {
    sheet: 'Rina',
    name: 'core_pen_',
    tag: {
      et: 'display',
      qt: 'final',
      q: 'pen_',
      sheet: 'Rina',
      name: 'core_pen_',
    },
  },
  ability_electric_dmg_: {
    sheet: 'Rina',
    name: 'ability_electric_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dmg_',
      sheet: 'Rina',
      attribute: 'electric',
      name: 'ability_electric_dmg_',
    },
  },
  potential_pen_: {
    sheet: 'Rina',
    name: 'potential_pen_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'pen_',
      sheet: 'Rina',
      name: 'potential_pen_',
    },
  },
  potential_atk: {
    sheet: 'Rina',
    name: 'potential_atk',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'atk',
      sheet: 'Rina',
      name: 'potential_atk',
    },
  },
  potential_def: {
    sheet: 'Rina',
    name: 'potential_def',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'def',
      sheet: 'Rina',
      name: 'potential_def',
    },
  },
  m2_common_dmg_: {
    sheet: 'Rina',
    name: 'm2_common_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'common_dmg_',
      sheet: 'Rina',
      name: 'm2_common_dmg_',
    },
  },
  m4_enerRegen: {
    sheet: 'Rina',
    name: 'm4_enerRegen',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'enerRegen',
      sheet: 'Rina',
      name: 'm4_enerRegen',
    },
  },
  m6_electric_dmg_: {
    sheet: 'Rina',
    name: 'm6_electric_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dmg_',
      sheet: 'Rina',
      attribute: 'electric',
      name: 'm6_electric_dmg_',
    },
  },
} as const
export const conditionals = {
  active_char: { sheet: 'Rina', name: 'active_char', type: 'bool' },
  exSpecial_chain_ult_hit: {
    sheet: 'Rina',
    name: 'exSpecial_chain_ult_hit',
    type: 'bool',
  },
  minions_onField: { sheet: 'Rina', name: 'minions_onField', type: 'bool' },
  shocked_enemy: { sheet: 'Rina', name: 'shocked_enemy', type: 'bool' },
  within_10m: { sheet: 'Rina', name: 'within_10m', type: 'bool' },
} as const
export const formulas = {
  standardDmgInst: {
    sheet: 'Rina',
    name: 'standardDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'Rina',
      attribute: 'electric',
      name: 'standardDmgInst',
    },
  },
  anomalyDmgInst: {
    sheet: 'Rina',
    name: 'anomalyDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Rina',
      attribute: 'electric',
      damageType1: 'anomaly',
      name: 'anomalyDmgInst',
    },
  },
  disorderDmgInst_electric: {
    sheet: 'Rina',
    name: 'disorderDmgInst_electric',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Rina',
      attribute: 'electric',
      damageType1: 'disorder',
      name: 'disorderDmgInst_electric',
    },
  },
  vortexDmgInst_electric: {
    sheet: 'Rina',
    name: 'vortexDmgInst_electric',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Rina',
      attribute: 'electric',
      damageType1: 'vortex',
      name: 'vortexDmgInst_electric',
    },
  },
  anomalyBuildupInst: {
    sheet: 'Rina',
    name: 'anomalyBuildupInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomBuildup',
      sheet: 'Rina',
      attribute: 'electric',
      name: 'anomalyBuildupInst',
    },
  },
  dazeInst: {
    sheet: 'Rina',
    name: 'dazeInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'dazeBuildup',
      sheet: 'Rina',
      attribute: 'electric',
      name: 'dazeInst',
    },
  },
} as const
