import { conditionalEntries, ownBuff } from '../util'
import { squad } from './testSquad'

// ZZZ 3.4: "When Zhao is within any Ether Veil, the whole squad's DMG increases
// by 10%", up to 40% at 27,000 initial Max HP.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1341.json#L1542

type Setup = { inEtherVeil?: number; etherVeilWellspring?: number; hp?: number }
/** Zhao at 15,000 initial Max HP, where the bonus is 10%, unless `hp` is set */
const zhao = ({ hp = 15_000, ...conds }: Setup = {}) => {
  const bare = squad([{ key: 'Zhao' }]).initial('Zhao', 'hp')
  return {
    key: 'Zhao' as const,
    stats: [ownBuff.initial.hp.add(hp - bare)],
    conds,
  }
}

/** The other Agents with an Ether Veil toggle, all named `etherVeil` */
const others = [
  'Aria',
  'NangongYu',
  'Sunna',
  'Cissia',
  'Lucia',
  'Yidhari',
] as const

describe("Zhao's Additional Ability", () => {
  it.each(others)(
    'gives every squad member 10% DMG once in the Ether Veil of %s',
    (source) => {
      const members = [source, 'Zhao', 'Piper'] as const
      const dmg_ = (on: number, setup: Setup = {}) => {
        const { final } = squad([
          { key: source, conds: { etherVeil: on } },
          zhao(setup),
          { key: 'Piper' },
        ])
        return members.map((key) => final(key, 'common_dmg_'))
      }
      const expectBonus = (actual: number[], bonus: number) =>
        dmg_(0).forEach((off, index) =>
          expect(actual[index] - off).toBeCloseTo(bonus, 8)
        )
      expect(dmg_(0)[2]).toBe(0)
      expectBonus(dmg_(1), 0.1)
      expectBonus(dmg_(0, { inEtherVeil: 1 }), 0.1)
      expectBonus(dmg_(1, { etherVeilWellspring: 1 }), 0.1)
      expectBonus(dmg_(1, { etherVeilWellspring: 1, inEtherVeil: 1 }), 0.1)
    }
  )

  it.each([
    { conds: {}, bonuses: [0, 0, 0] },
    { conds: { etherVeilWellspring: 1 }, bonuses: [0.1, 0.25, 0.4] },
    { conds: { inEtherVeil: 1 }, bonuses: [0.1, 0.25, 0.4] },
    {
      conds: { etherVeilWellspring: 1, inEtherVeil: 1 },
      bonuses: [0.1, 0.25, 0.4],
    },
  ])(
    'gives $bonuses at 15,000, 21,000 and 30,000 initial Max HP with $conds',
    ({ conds, bonuses }) => {
      ;[15_000, 21_000, 30_000].forEach((hp, index) => {
        const { final } = squad([
          { key: 'Anby' },
          { key: 'Piper' },
          zhao({ ...conds, hp }),
        ])
        for (const key of ['Zhao', 'Anby', 'Piper'] as const)
          expect(final(key, 'common_dmg_')).toBeCloseTo(bonuses[index], 8)
      })
    }
  )

  it('needs an Attack, Anomaly or Support Agent in the squad', () => {
    const { final } = squad([
      zhao({ etherVeilWellspring: 1, inEtherVeil: 1 }),
      { key: 'Koleda' },
    ])
    expect(final('Koleda', 'common_dmg_')).toBe(0)
  })

  it('ignores a saved Ether Veil from an Agent outside the squad', () => {
    const bonus = (inEtherVeil: number) =>
      squad(
        [zhao({ inEtherVeil }), { key: 'Piper' }],
        others.map((source) =>
          conditionalEntries(source, source, null)('etherVeil', 1)
        )
      ).final('Piper', 'common_dmg_')
    expect(bonus(0)).toBe(0)
    expect(bonus(1)).toBeCloseTo(0.1, 8)
  })
})
