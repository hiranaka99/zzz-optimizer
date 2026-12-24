import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { discTagMapNodeEntries } from '../..'
import { type SquadMember, squad } from '../char/testSquad'
import { conditionalEntries } from '../util'

// ZZZ 3.4: "When the equipper is within any Ether Veil, their CRIT Rate
// increases by 10%." An Attack equipper also gains 10% CRIT Rate and 10% ATK
// for activating or extending one.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/equipment/33500.json#L5

/** Every Ether Veil with a toggle of its own */
const veils = [
  ['Aria', 'etherVeil'],
  ['NangongYu', 'etherVeil'],
  ['Sunna', 'etherVeil'],
  ['Cissia', 'etherVeil'],
  ['Lucia', 'etherVeil'],
  ['Yidhari', 'etherVeil'],
  ['Zhao', 'etherVeilWellspring'],
] as const satisfies [CharacterKey, string][]

type Settings = { inEtherVeil?: number; activateExtendVeil?: number }
const settings = (wearer: CharacterKey, conds: Settings) =>
  Object.entries(conds).map(([name, value]) =>
    conditionalEntries('WhiteWaterBallad', wearer, null)(name, value)
  )

/** What `member` gains from the pieces that `wearer` has, with these settings */
function gained(
  members: readonly SquadMember[],
  wearer: CharacterKey,
  conds: Settings = {},
  { member = wearer, pieces = 4 } = {}
) {
  const stats = (count: number) => {
    const { final } = squad(
      members.map((m) =>
        m.key === wearer
          ? {
              ...m,
              stats: discTagMapNodeEntries({}, { WhiteWaterBallad: count }),
            }
          : m
      ),
      settings(wearer, conds)
    )
    return { crit_: final(member, 'crit_'), atk: final(member, 'atk') }
  }
  const [on, off] = [stats(pieces), stats(0)]
  return { crit_: on.crit_ - off.crit_, atk: on.atk - off.atk }
}

describe('4-piece White Water Ballad', () => {
  describe.each(veils)('in the Ether Veil of %s', (source, toggle) => {
    const veil = (on: number) => ({ key: source, conds: { [toggle]: on } })

    it.each([0, 1, 2])(
      'gives a wearer at position %i 10%% CRIT Rate once',
      (position) => {
        const crit_ = (on: number, conds?: Settings) => {
          const members: SquadMember[] = [veil(on), { key: 'Piper' }]
          members.splice(position, 0, { key: 'Anby' })
          return gained(members, 'Anby', conds).crit_
        }
        expect(crit_(0)).toBeCloseTo(0, 8)
        expect(crit_(1)).toBeCloseTo(0.1, 8)
        expect(crit_(0, { inEtherVeil: 1 })).toBeCloseTo(0.1, 8)
        expect(crit_(1, { inEtherVeil: 1 })).toBeCloseTo(0.1, 8)
      }
    )

    it('gives it to the Agent who activated the Ether Veil', () => {
      const crit_ = (on: number) =>
        gained([{ key: 'Anby' }, veil(on), { key: 'Piper' }], source).crit_
      expect(crit_(0)).toBeCloseTo(0, 8)
      expect(crit_(1)).toBeCloseTo(0.1, 8)
    })

    it('gives it to an Agent without a squad', () => {
      expect(gained([veil(0)], source).crit_).toBeCloseTo(0, 8)
      expect(gained([veil(1)], source).crit_).toBeCloseTo(0.1, 8)
    })
  })

  it('gives 10% CRIT Rate once with several Ether Veils on', () => {
    const members = [
      { key: 'Lucia', conds: { etherVeil: 1 } },
      { key: 'Cissia', conds: { etherVeil: 1 } },
      { key: 'Aria', conds: { etherVeil: 1 } },
    ] as const
    for (const { key } of members)
      expect(gained(members, key, { inEtherVeil: 1 }).crit_).toBeCloseTo(0.1, 8)
  })

  it('gives nothing to squad members without the discs', () => {
    const members = [
      { key: 'Anby' },
      { key: 'Lucia', conds: { etherVeil: 1 } },
      { key: 'Billy' },
    ] as const
    const conds = { inEtherVeil: 1, activateExtendVeil: 1 }
    for (const member of ['Lucia', 'Billy'] as const)
      expect(gained(members, 'Anby', conds, { member })).toEqual({
        crit_: 0,
        atk: 0,
      })
  })

  it('needs four pieces', () => {
    const members = [
      { key: 'Billy' },
      { key: 'Lucia', conds: { etherVeil: 1 } },
    ] as const
    const conds = { inEtherVeil: 1, activateExtendVeil: 1 }
    for (const pieces of [2, 3])
      expect(gained(members, 'Billy', conds, { pieces })).toEqual({
        crit_: 0,
        atk: 0,
      })
  })

  it('ignores a saved Ether Veil from an Agent outside the squad', () => {
    const saved = veils.map(([source, toggle]) =>
      conditionalEntries(source, source, null)(toggle, 1)
    )
    const crit_ = (count: number) =>
      squad(
        [
          {
            key: 'Anby',
            stats: discTagMapNodeEntries({}, { WhiteWaterBallad: count }),
          },
          { key: 'Piper' },
        ],
        saved
      ).final('Anby', 'crit_')
    expect(crit_(4)).toBeCloseTo(crit_(0), 8)
  })

  describe('when the equipper activates or extends an Ether Veil', () => {
    const lucia = { key: 'Lucia', conds: { etherVeil: 1 } } as const
    // Billy's ATK without gear is his initial ATK, so 10% is a tenth of it
    const billy = squad([{ key: 'Billy' }]).initial('Billy', 'atk')

    it.each<[Settings, boolean, number, number]>([
      [{}, false, 0, 0],
      [{}, true, 0.1, 0],
      [{ inEtherVeil: 1 }, false, 0.1, 0],
      [{ activateExtendVeil: 1 }, false, 0.1, 0.1],
      [{ activateExtendVeil: 1 }, true, 0.2, 0.1],
      [{ activateExtendVeil: 1, inEtherVeil: 1 }, true, 0.2, 0.1],
    ])(
      'with %j and a squad Ether Veil %s, an Attack equipper gains %d CRIT Rate and %d ATK',
      (conds, inSquad, crit_, atk_) => {
        const members = [
          { key: 'Billy' as const },
          inSquad ? lucia : { key: 'Lucia' as const },
        ]
        const gain = gained(members, 'Billy', conds)
        expect(gain.crit_).toBeCloseTo(crit_, 8)
        expect(gain.atk).toBeCloseTo(billy * atk_, 6)
      }
    )

    it('gives other specialties nothing', () => {
      const gain = gained([{ key: 'Anby' }], 'Anby', { activateExtendVeil: 1 })
      expect(gain).toEqual({ crit_: 0, atk: 0 })
    })
  })
})
