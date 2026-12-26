// WARNING: Generated file, do not modify
export const buffs = {
  core_dmg_: {
    sheet: 'ZhuYuan',
    name: 'core_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'common_dmg_',
      sheet: 'ZhuYuan',
      name: 'core_dmg_',
    },
  },
  ability_crit_: {
    sheet: 'ZhuYuan',
    name: 'ability_crit_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'crit_',
      sheet: 'ZhuYuan',
      name: 'ability_crit_',
    },
  },
  m2_dmg_red_: {
    sheet: 'ZhuYuan',
    name: 'm2_dmg_red_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dmg_red_',
      sheet: 'ZhuYuan',
      name: 'm2_dmg_red_',
    },
  },
  m2_basic_dash_ether_dmg_: {
    sheet: 'ZhuYuan',
    name: 'm2_basic_dash_ether_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dmg_',
      sheet: 'ZhuYuan',
      attribute: 'ether',
      name: 'm2_basic_dash_ether_dmg_',
    },
  },
  m4_basic_dash_ether_res_ign_: {
    sheet: 'ZhuYuan',
    name: 'm4_basic_dash_ether_res_ign_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'resIgn_',
      sheet: 'ZhuYuan',
      attribute: 'ether',
      name: 'm4_basic_dash_ether_res_ign_',
    },
  },
} as const
export const conditionals = {
  ex_chain_ult_used: {
    sheet: 'ZhuYuan',
    name: 'ex_chain_ult_used',
    type: 'bool',
  },
  shotshells_hit: {
    sheet: 'ZhuYuan',
    name: 'shotshells_hit',
    type: 'num',
    int_only: true,
    min: 0,
    max: 5,
  },
  suppresive_mode: { sheet: 'ZhuYuan', name: 'suppresive_mode', type: 'bool' },
} as const
export const formulas = {
  standardDmgInst: {
    sheet: 'ZhuYuan',
    name: 'standardDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'ZhuYuan',
      attribute: 'ether',
      name: 'standardDmgInst',
    },
  },
  catsGaze: {
    sheet: 'ZhuYuan',
    name: 'catsGaze',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'ZhuYuan',
      attribute: 'ether',
      name: 'catsGaze',
    },
  },
  anomalyDmgInst: {
    sheet: 'ZhuYuan',
    name: 'anomalyDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'ZhuYuan',
      attribute: 'ether',
      damageType1: 'anomaly',
      name: 'anomalyDmgInst',
    },
  },
  disorderDmgInst_ether: {
    sheet: 'ZhuYuan',
    name: 'disorderDmgInst_ether',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'ZhuYuan',
      attribute: 'ether',
      damageType1: 'disorder',
      name: 'disorderDmgInst_ether',
    },
  },
  vortexDmgInst_ether: {
    sheet: 'ZhuYuan',
    name: 'vortexDmgInst_ether',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'ZhuYuan',
      attribute: 'ether',
      damageType1: 'vortex',
      name: 'vortexDmgInst_ether',
    },
  },
  anomalyBuildupInst: {
    sheet: 'ZhuYuan',
    name: 'anomalyBuildupInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomBuildup',
      sheet: 'ZhuYuan',
      attribute: 'ether',
      name: 'anomalyBuildupInst',
    },
  },
  dazeInst: {
    sheet: 'ZhuYuan',
    name: 'dazeInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'dazeBuildup',
      sheet: 'ZhuYuan',
      attribute: 'ether',
      name: 'dazeInst',
    },
  },
  m6_ether_afterglow: {
    sheet: 'ZhuYuan',
    name: 'm6_ether_afterglow',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'ZhuYuan',
      attribute: 'ether',
      damageType1: 'elemental',
      name: 'm6_ether_afterglow',
    },
  },
} as const
