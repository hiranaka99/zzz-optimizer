// WARNING: Generated file, do not modify
export const buffs = {
  core_anomProf: {
    sheet: 'Seth',
    name: 'core_anomProf',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'anomProf',
      sheet: 'Seth',
      name: 'core_anomProf',
    },
  },
  ability_anomBuildupRes_: {
    sheet: 'Seth',
    name: 'ability_anomBuildupRes_',
    tag: {
      et: 'display',
      qt: 'common',
      q: 'anomBuildupRes_',
      sheet: 'Seth',
      name: 'ability_anomBuildupRes_',
    },
  },
  m2_basic_electric_anomBuildup_: {
    sheet: 'Seth',
    name: 'm2_basic_electric_anomBuildup_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'anomBuildup_',
      sheet: 'Seth',
      attribute: 'electric',
      damageType1: 'basic',
      name: 'm2_basic_electric_anomBuildup_',
    },
  },
  m4_defensiveAssist_dazeInc_: {
    sheet: 'Seth',
    name: 'm4_defensiveAssist_dazeInc_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dazeInc_',
      sheet: 'Seth',
      damageType1: 'defensiveAssist',
      name: 'm4_defensiveAssist_dazeInc_',
    },
  },
  m6_finishingMove_addlMult_: {
    sheet: 'Seth',
    name: 'm6_finishingMove_addlMult_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'addlMult_',
      sheet: 'Seth',
      name: 'm6_finishingMove_addlMult_',
    },
  },
  m6_crit_: {
    sheet: 'Seth',
    name: 'm6_crit_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'crit_',
      sheet: 'Seth',
      name: 'm6_crit_',
    },
  },
  m6_crit_dmg_: {
    sheet: 'Seth',
    name: 'm6_crit_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'crit_dmg_',
      sheet: 'Seth',
      name: 'm6_crit_dmg_',
    },
  },
} as const
export const conditionals = {
  chain_finish_hit: { sheet: 'Seth', name: 'chain_finish_hit', type: 'bool' },
  shield_active: { sheet: 'Seth', name: 'shield_active', type: 'bool' },
} as const
export const formulas = {
  standardDmgInst: {
    sheet: 'Seth',
    name: 'standardDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'Seth',
      attribute: 'electric',
      name: 'standardDmgInst',
    },
  },
  anomalyDmgInst: {
    sheet: 'Seth',
    name: 'anomalyDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Seth',
      attribute: 'electric',
      damageType1: 'anomaly',
      name: 'anomalyDmgInst',
    },
  },
  disorderDmgInst_electric: {
    sheet: 'Seth',
    name: 'disorderDmgInst_electric',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Seth',
      attribute: 'electric',
      damageType1: 'disorder',
      name: 'disorderDmgInst_electric',
    },
  },
  vortexDmgInst_electric: {
    sheet: 'Seth',
    name: 'vortexDmgInst_electric',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Seth',
      attribute: 'electric',
      damageType1: 'vortex',
      name: 'vortexDmgInst_electric',
    },
  },
  anomalyBuildupInst: {
    sheet: 'Seth',
    name: 'anomalyBuildupInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomBuildup',
      sheet: 'Seth',
      attribute: 'electric',
      name: 'anomalyBuildupInst',
    },
  },
  dazeInst: {
    sheet: 'Seth',
    name: 'dazeInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'dazeBuildup',
      sheet: 'Seth',
      attribute: 'electric',
      name: 'dazeInst',
    },
  },
  core_shield: {
    sheet: 'Seth',
    name: 'core_shield',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'shield',
      sheet: 'Seth',
      name: 'core_shield',
    },
  },
} as const
