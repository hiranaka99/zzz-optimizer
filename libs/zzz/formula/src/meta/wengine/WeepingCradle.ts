// WARNING: Generated file, do not modify
export const buffs = {
  cond_enerRegen: {
    sheet: 'WeepingCradle',
    name: 'cond_enerRegen',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'enerRegen',
      sheet: 'WeepingCradle',
      name: 'cond_enerRegen',
    },
  },
  cond_dmg_: {
    sheet: 'WeepingCradle',
    name: 'cond_dmg_',
    tag: {
      et: 'display',
      qt: 'combat',
      q: 'common_dmg_',
      sheet: 'WeepingCradle',
      name: 'cond_dmg_',
    },
  },
} as const
export const conditionals = {
  attack: { sheet: 'WeepingCradle', name: 'attack', type: 'bool' },
  offField: { sheet: 'WeepingCradle', name: 'offField', type: 'bool' },
  stacks: {
    sheet: 'WeepingCradle',
    name: 'stacks',
    type: 'num',
    int_only: true,
    min: 0,
    max: 6,
  },
} as const
export const formulas = {} as const
