import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import { listTeammateTeamBuffReads } from '../../util'
import { listedTargetValue } from './listedTargetValue'
import { squad } from './testSquad'

const key = 'Sunbringer'

/** Sunbringer and `mates`, with every hit a CRIT and no other toggle on */
const withMates = (mates: readonly CharacterKey[], allWishesUnited = 1) =>
  squad(
    [{ key, conds: { allWishesUnited } }, ...mates.map((key) => ({ key }))],
    [],
    'crit'
  )
type Squad = ReturnType<typeof withMates>

/** Sunbringer's buffs that are listed for `member` with a value */
function listed({ calc }: Squad, member: CharacterKey) {
  const view = calc.withTag({ src: key, dst: member })
  return listTeammateTeamBuffReads(view, key, 0)
    .map((buff) => [buff.tag.name, view.compute(buff).val])
    .filter(([, value]) => value)
}

// "When another character in your squad is a Stun, Defense, or Armorer
// character: [...] all Armorer Agents in the squad enter the All Wishes United
// state", which increases Laceration DMG by 25%:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1601.json#L2722
const armorers = ['Sunbringer', 'Claret'] as const
// Koleda is a Stun Agent
const mates = ['Claret', 'Koleda'] as const

it('leaves a non-Armorer at 150% Laceration DMG and lists no buff for them', () => {
  const on = withMates(mates)
  expect(on.final('Koleda', 'laceration_dmg_')).toBeCloseTo(1.5, 8)
  expect(listed(on, 'Koleda')).toEqual([])
})

it.each(armorers.map((member) => ({ member })))(
  "raises $member's Laceration DMG from 150% to 175%",
  ({ member }) => {
    const [off, on] = [withMates(mates, 0), withMates(mates)]
    expect(off.final(member, 'laceration_dmg_')).toBeCloseTo(1.5, 8)
    expect(on.final(member, 'laceration_dmg_')).toBeCloseTo(1.75, 8)
    expect(listed(on, member)).toEqual([
      ['ability_laceration_dmg_', expect.closeTo(0.25, 8)],
    ])
    // Laceration DMG adds to the 100% of the hit, as CRIT DMG does
    const sharp = ({ calc }: Squad) =>
      listedTargetValue(calc, member, 'sharpDmgInst')
    expect(sharp(on) / sharp(off)).toBeCloseTo(2.75 / 2.5, 8)
  }
)

it.each([
  { state: 'the state off', mates, toggle: 0 },
  // An Attack and a Support Agent don't meet the squad condition
  {
    state: 'no Stun, Defense or other Armorer Agent',
    mates: ['Soldier11', 'Lucia'],
    toggle: 1,
  },
] as const)('gives nobody the bonus with $state', ({ mates, toggle }) => {
  const calc = withMates(mates, toggle)
  for (const member of [key, ...mates] as const) {
    expect(calc.final(member, 'laceration_dmg_'), member).toBeCloseTo(1.5, 8)
    expect(listed(calc, member), member).toEqual([])
  }
})
