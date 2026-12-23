import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import { squad } from './testSquad'

const key = 'Claret'

/** Claret and `mates`, with no other toggle on */
const withMates = (mates: readonly CharacterKey[], remnantEdge = 1) =>
  squad([{ key, conds: { remnantEdge } }, ...mates.map((key) => ({ key }))])

// "When another character in your squad is a Stun or Armorer character, or
// shares the same attribute: [...] all Armorer Agents in the squad enter Remnant
// Edge", which increases Laceration DMG by 25%:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1611.json#L2103
// Sunbringer is an Armorer Agent, Koleda a Stun Agent
const mates = ['Sunbringer', 'Koleda'] as const

it('raises only Armorer Agents from 150% to 175% Laceration DMG', () => {
  const on = withMates(mates)
  expect(on.final('Claret', 'laceration_dmg_')).toBeCloseTo(1.75, 8)
  expect(on.final('Sunbringer', 'laceration_dmg_')).toBeCloseTo(1.75, 8)
  expect(on.final('Koleda', 'laceration_dmg_')).toBeCloseTo(1.5, 8)
})

it.each([
  { state: 'Remnant Edge off', mates, toggle: 0 },
  // A Fire Attack and an Ether Support Agent don't meet the squad condition
  {
    state: 'no Stun and no other Electric or Armorer Agent',
    mates: ['Soldier11', 'Nicole'],
    toggle: 1,
  },
] as const)('gives nobody the bonus with $state', ({ mates, toggle }) => {
  const calc = withMates(mates, toggle)
  for (const member of [key, ...mates] as const)
    expect(calc.final(member, 'laceration_dmg_'), member).toBeCloseTo(1.5, 8)
})
