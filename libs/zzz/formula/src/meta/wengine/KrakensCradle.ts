// WARNING: Generated file, do not modify
export const buffs = {
  ice_sheer_dmg_: {
    sheet: 'KrakensCradle',
    name: 'ice_sheer_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'sheer_dmg_',
      sheet: 'KrakensCradle',
      attribute: 'ice',
      name: 'ice_sheer_dmg_',
    },
  },
  crit_: {
    sheet: 'KrakensCradle',
    name: 'crit_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'crit_',
      sheet: 'KrakensCradle',
      name: 'crit_',
    },
  },
} as const
export const conditionals = {
  hpBelow50: { sheet: 'KrakensCradle', name: 'hpBelow50', type: 'bool' },
  hpDecreased: {
    sheet: 'KrakensCradle',
    name: 'hpDecreased',
    type: 'num',
    int_only: true,
    min: 0,
    max: 3,
  },
} as const
export const formulas = {} as const
