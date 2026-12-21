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

  // Sunna's M2 gives the squad 10% ATK in any Ether Veil (HakushinData
  // c89ce79, character/1491.json:1679). Level 1, Core 0 ATK is 107, 108 and 95
  // (stats/Data/Characters/{NangongYu,Sunna,Anby}.json:8).
  it.each([
    // Mindscape, Nangong Yu, Sunna, other Veil, final ATK of all three
    [1, 1, 0, 0, 157, 158, 145],
    [2, 0, 0, 0, 107, 108, 95],
    [2, 1, 0, 0, 167.7, 168.8, 154.5],
    [2, 1, 1, 0, 167.7, 168.8, 154.5],
    [2, 1, 0, 1, 167.7, 168.8, 154.5],
    [6, 1, 1, 1, 167.7, 168.8, 154.5],
  ])(
    "counts for Sunna's M2 at M%i (Nangong Yu %i, Sunna %i, other %i)",
    (mindscape, nangongYu, sunna, otherEtherVeil, ...expected) => {
      const build = { level: 1, promotion: 0, core: 0 }
      const members = [key, 'Sunna', 'Anby'] as const
      const team = squad([
        { ...build, key, conds: { etherVeil: nangongYu } },
        {
          ...build,
          key: 'Sunna',
          mindscape,
          conds: { etherVeil: sunna, otherEtherVeil },
        },
        { ...build, key: 'Anby' },
      ])
      expect(members.map((key) => team.initial(key, 'atk'))).toEqual([
        107, 108, 95,
      ])
      members.forEach((key, index) =>
        expect(team.final(key, 'atk')).toBeCloseTo(expected[index])
      )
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

  it("ignores a saved Veil from an absent Nangong Yu for Sunna's M2", () => {
    const build = [{ key: 'Sunna', mindscape: 2 }, { key: 'Anby' }] as const
    const plain = squad(build)
    const team = squad(build, [
      conditionalEntries(key, key, null)('etherVeil', 1),
    ])
    for (const member of ['Sunna', 'Anby'] as const)
      expect(team.final(member, 'atk')).toBe(plain.final(member, 'atk'))
  })
})
