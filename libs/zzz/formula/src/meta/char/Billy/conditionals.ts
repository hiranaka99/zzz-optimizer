// WARNING: Generated file, do not modify
export const conditionals = {
  crouchingShot: { sheet: 'Billy', name: 'crouchingShot', type: 'bool' },
  m4_proximity: {
    sheet: 'Billy',
    name: 'm4_proximity',
    type: 'list',
    list: ['within20', 'within15', 'within10', 'within5'],
  },
  m6_stacks: {
    sheet: 'Billy',
    name: 'm6_stacks',
    type: 'num',
    int_only: true,
    min: 0,
    max: 5,
  },
  ult_dmg_stacks: {
    sheet: 'Billy',
    name: 'ult_dmg_stacks',
    type: 'num',
    int_only: true,
    min: 0,
    max: 2,
  },
} as const
