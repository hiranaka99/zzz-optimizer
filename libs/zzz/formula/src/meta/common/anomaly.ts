// WARNING: Generated file, do not modify
export const buffs = {
  frostbite_crit_dmg_: {
    sheet: 'anomaly',
    name: 'frostbite_crit_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'crit_dmg_',
      sheet: 'anomaly',
      name: 'frostbite_crit_dmg_',
    },
  },
  windswept_direct_dmg_: {
    sheet: 'anomaly',
    name: 'windswept_direct_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'direct_dmg_',
      sheet: 'anomaly',
      name: 'windswept_direct_dmg_',
    },
  },
} as const
export const conditionals = {
  anomTimePassed: {
    sheet: 'anomaly',
    name: 'anomTimePassed',
    type: 'num',
    int_only: false,
    min: 0,
    max: 30,
  },
  contaminatedAttribute: {
    sheet: 'anomaly',
    name: 'contaminatedAttribute',
    type: 'list',
    list: ['fire', 'ice', 'electric', 'physical', 'ether'],
  },
  enemyAnomaly: {
    sheet: 'anomaly',
    name: 'enemyAnomaly',
    type: 'list',
    list: [
      'fire',
      'electric',
      'ether',
      'physical',
      'ice',
      'frost',
      'wind',
      'genesisFlare',
    ],
  },
  enemyAnomalyBuilder: {
    sheet: 'anomaly',
    name: 'enemyAnomalyBuilder',
    type: 'num',
    int_only: true,
    min: 0,
  },
  frostbite: { sheet: 'anomaly', name: 'frostbite', type: 'bool' },
  vortexWindsweptFirst: {
    sheet: 'anomaly',
    name: 'vortexWindsweptFirst',
    type: 'bool',
  },
  windswept: { sheet: 'anomaly', name: 'windswept', type: 'bool' },
} as const
export const formulas = {} as const
