// WARNING: Generated file, do not modify
export const buffs = {
  core_physical_anomBuildup_: {
    sheet: 'Piper',
    name: 'core_physical_anomBuildup_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'anomBuildup_',
      sheet: 'Piper',
      attribute: 'physical',
      name: 'core_physical_anomBuildup_',
    },
  },
  ability_common_dmg_: {
    sheet: 'Piper',
    name: 'ability_common_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'common_dmg_',
      sheet: 'Piper',
      name: 'ability_common_dmg_',
    },
  },
  m2_physical_dmg_: {
    sheet: 'Piper',
    name: 'm2_physical_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'dmg_',
      sheet: 'Piper',
      attribute: 'physical',
      name: 'm2_physical_dmg_',
    },
  },
} as const
export const conditionals = {
  power: {
    sheet: 'Piper',
    name: 'power',
    type: 'num',
    int_only: true,
    min: 0,
    max: 30,
  },
} as const
export const formulas = {
  standardDmgInst: {
    sheet: 'Piper',
    name: 'standardDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'Piper',
      attribute: 'physical',
      name: 'standardDmgInst',
    },
  },
  catsGaze: {
    sheet: 'Piper',
    name: 'catsGaze',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'standardDmg',
      sheet: 'Piper',
      attribute: 'physical',
      name: 'catsGaze',
    },
  },
  anomalyDmgInst: {
    sheet: 'Piper',
    name: 'anomalyDmgInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Piper',
      attribute: 'physical',
      damageType1: 'anomaly',
      name: 'anomalyDmgInst',
    },
  },
  disorderDmgInst_physical: {
    sheet: 'Piper',
    name: 'disorderDmgInst_physical',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Piper',
      attribute: 'physical',
      damageType1: 'disorder',
      name: 'disorderDmgInst_physical',
    },
  },
  vortexDmgInst_physical: {
    sheet: 'Piper',
    name: 'vortexDmgInst_physical',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmg',
      sheet: 'Piper',
      attribute: 'physical',
      damageType1: 'vortex',
      name: 'vortexDmgInst_physical',
    },
  },
  anomalyBuildupInst: {
    sheet: 'Piper',
    name: 'anomalyBuildupInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'anomBuildup',
      sheet: 'Piper',
      attribute: 'physical',
      name: 'anomalyBuildupInst',
    },
  },
  dazeInst: {
    sheet: 'Piper',
    name: 'dazeInst',
    tag: {
      et: 'own',
      qt: 'formula',
      q: 'dazeBuildup',
      sheet: 'Piper',
      attribute: 'physical',
      name: 'dazeInst',
    },
  },
} as const
