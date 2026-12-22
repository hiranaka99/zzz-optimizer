import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { type CritMode, squad } from './testSquad'

const key = 'Cissia'

const hits = {
  Cissia: 'BasicAttackSerpentsKiss_0:standardDmg',
  Ellen: 'BasicAttackSawTeethTrimming_0:standardDmg',
  Koleda: 'BasicAttackSmashNBash_0:standardDmg',
  Nicole: 'BasicAttackCunningCombo_0:standardDmg',
  Rina: 'BasicAttackWhackTheDimwit_0:standardDmg',
} as const
type Member = keyof typeof hits

/** CRIT DMG in `member`'s hit: how much more a CRIT deals than a non-CRIT */
function critDmg(
  members: Member[],
  member: Member,
  conds: Record<string, number>
) {
  const damage = (critMode: CritMode) =>
    squad(
      members.map((key) => (key === 'Cissia' ? { key, conds } : { key })),
      [],
      critMode
    ).formula(member as CharacterKey, hits[member] as never)
  expect(damage('nonCrit')).toBeGreaterThan(0)
  return damage('crit') / damage('nonCrit') - 1
}

/** CRIT DMG that Cissia's settings `conds` add to each member's hit */
const gains = (members: Member[], conds: Record<string, number>) =>
  Object.fromEntries(
    members.map((member) => [
      member,
      Number(
        (
          critDmg(members, member, conds) - critDmg(members, member, {})
        ).toFixed(6)
      ),
    ])
  )

// ZZZ 3.4 Additional Ability: Festering Venom, HakushinData c89ce79,
// character/1521.json#L1478. "When another character in your squad is a Stun
// character or shares the same attribute: While possessing Venom, increases
// all squad members' CRIT DMG by 40%, with Cissia gaining an additional 10%."
// Koleda is a Fire Stun Agent and Rina an Electric Support Agent. Ellen (Ice,
// Attack) and Nicole (Ether, Support) are neither.
describe('Cissia — Additional Ability: Festering Venom', () => {
  it.each(['Koleda', 'Rina'] as const)(
    'with Venom and %s, gives teammates 40% CRIT DMG and Cissia 50%',
    (teammate) => {
      expect(gains([key, teammate, 'Ellen'], { venom: 1 })).toEqual({
        Cissia: 0.5,
        [teammate]: 0.4,
        Ellen: 0.4,
      })
    }
  )

  it('gives nothing without another Stun or Electric Agent', () => {
    expect(gains([key], { venom: 1 })).toEqual({ Cissia: 0 })
    expect(gains([key, 'Ellen', 'Nicole'], { venom: 1 })).toEqual({
      Cissia: 0,
      Ellen: 0,
      Nicole: 0,
    })
  })

  it.each(['Koleda', 'Rina'] as const)(
    'gives nothing with %s while Venom is off',
    (teammate) => {
      const off = { venom: 0 }
      expect(critDmg([key, teammate], key, off)).toBeCloseTo(
        critDmg([key], key, off)
      )
      for (const member of [teammate, 'Ellen'] as const)
        expect(critDmg([key, teammate, 'Ellen'], member, off)).toBeCloseTo(
          critDmg([teammate, 'Ellen'], member, off)
        )
    }
  )
})

// ZZZ 3.4 Ultimate: Ophidiophobia, HakushinData c89ce79,
// character/1521.json#L1013. "After using this skill, activate Ether Veil:
// Cold-Blooded, lasting 30s. All squad members' CRIT DMG increases by 5% for
// the duration."
describe('Cissia — Ether Veil: Cold-Blooded', () => {
  it('gives every squad member 5% CRIT DMG without Venom or the squad condition', () => {
    expect(gains([key], { etherVeil: 1 })).toEqual({ Cissia: 0.05 })
    expect(gains([key, 'Ellen', 'Nicole'], { etherVeil: 1 })).toEqual({
      Cissia: 0.05,
      Ellen: 0.05,
      Nicole: 0.05,
    })
  })

  it('adds to the Additional Ability', () => {
    expect(gains([key, 'Koleda', 'Ellen'], { venom: 1, etherVeil: 1 })).toEqual(
      { Cissia: 0.55, Koleda: 0.45, Ellen: 0.45 }
    )
  })
})
