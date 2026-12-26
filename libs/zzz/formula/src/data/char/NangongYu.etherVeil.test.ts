import { conditionalEntries } from '../util'
import { squad } from './testSquad'

const key = 'NangongYu' as const

// ZZZ 3.4 Ultimate: Meteor Shower, HakushinData c89ce79,
// character/1511.json:1014.
describe('Nangong Yu — Ether Veil: Delusion Reprise', () => {
  it('gives every squad member 50 ATK in combat only', () => {
    const members = [key, 'Anby', 'Piper'] as const
    const build = (etherVeil: number) =>
      squad([{ key, conds: { etherVeil } }, { key: 'Anby' }, { key: 'Piper' }])
    const off = build(0)
    const on = build(1)
    for (const member of members) {
      expect(on.initial(member, 'atk')).toBe(off.initial(member, 'atk'))
      expect(on.final(member, 'atk') - off.final(member, 'atk')).toBeCloseTo(50)
    }
  })

  // The same Veil from Sunna (character/1491.json:706) and Aria
  // (character/1501.json:1335), which must not stack.
  it.each([
    [0, 0, 0, 0],
    [1, 0, 0, 50],
    [0, 1, 0, 50],
    [0, 0, 1, 50],
    [1, 1, 0, 50],
    [1, 0, 1, 50],
    [0, 1, 1, 50],
    [1, 1, 1, 50],
  ])(
    'grants the ATK once across the squad (Nangong Yu %i, Aria %i, Sunna %i)',
    (nangongYu, aria, sunna, grant) => {
      const members = [key, 'Aria', 'Sunna'] as const
      const plain = squad(members.map((key) => ({ key })))
      const team = squad([
        { key, conds: { etherVeil: nangongYu } },
        { key: 'Aria', conds: { etherVeil: aria } },
        { key: 'Sunna', conds: { etherVeil: sunna } },
      ])
      for (const member of members) {
        expect(team.initial(member, 'atk')).toBe(plain.initial(member, 'atk'))
        expect(
          team.final(member, 'atk') - plain.final(member, 'atk')
        ).toBeCloseTo(grant)
      }
    }
  )

  it.each([
    // Absent agent with a saved Veil, squad, present agent's Veil, ATK gained
    [key, 'Sunna', 0, 0],
    [key, 'Sunna', 1, 50],
    [key, 'Aria', 0, 0],
    [key, 'Aria', 1, 50],
    ['Aria', key, 0, 0],
    ['Aria', key, 1, 50],
    ['Sunna', key, 0, 0],
    ['Sunna', key, 1, 50],
  ] as const)(
    'ignores a saved Veil from an absent %s for %s (own Veil %i)',
    (absent, present, etherVeil, grant) => {
      const plain = squad([{ key: present }, { key: 'Anby' }])
      const team = squad(
        [{ key: present, conds: { etherVeil } }, { key: 'Anby' }],
        [conditionalEntries(absent, absent, null)('etherVeil', 1)]
      )
      for (const member of [present, 'Anby'] as const)
        expect(
          team.final(member, 'atk') - plain.final(member, 'atk')
        ).toBeCloseTo(grant)
    }
  )
})
