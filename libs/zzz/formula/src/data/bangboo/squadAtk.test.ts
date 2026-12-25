import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import biggestFan from '@genshin-optimizer/zzz/stats/bangboo/BiggestFan'
import { bangbooReach, conditionalEntries, own } from '../..'
import type { SquadMember } from '../char/testSquad'
import { ownBuff } from '../util'
import { bangbooSquad } from './testSquad'

const star = (key: CharacterKey) =>
  conditionalEntries('Knightboo', key, null)('knightsStar', 1)
const gain = (
  withBangboo: ReturnType<typeof bangbooSquad>,
  without: ReturnType<typeof bangbooSquad>,
  key: CharacterKey
) => withBangboo.atk(key) - without.atk(key)

// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/bangboo/53017.json#L249
it.each([
  // [Bangboo level, Additional Ability level, ATK]
  [50, 5, 140],
  [1, 5, 42],
  [60, 1, 92],
  [1, 1, 21.2],
])(
  'gives the Agents with a Knight’s Star ATK: Knightboo Lv. %i, Additional Ability Lv. %i',
  (level, additionalAbility, atk) => {
    const members = [
      { key: 'Billy' },
      { key: 'Anby' },
      { key: 'Nicole' },
    ] as const
    const without = bangbooSquad(undefined, members)
    const squad = bangbooSquad(
      { key: 'Knightboo', level, additionalAbility },
      members,
      [star('Billy')]
    )
    expect(gain(squad, without, 'Billy')).toBeCloseTo(atk, 8)
    expect(squad.atk('Anby')).toBe(without.atk('Anby'))
    expect(squad.atk('Nicole')).toBe(without.atk('Nicole'))
  }
)

it('gives no ATK from Knightboo without a Support Agent', () => {
  const members = [{ key: 'Billy' }, { key: 'Anby' }] as const
  const squad = bangbooSquad({ key: 'Knightboo' }, members, [star('Billy')])
  expect(squad.atk('Billy')).toBe(bangbooSquad(undefined, members).atk('Billy'))
})

// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/bangboo/54010.json#L265
it.each<[number, CharacterKey[], number]>([
  [1, ['Billy', 'Aria', 'Sunna'], 50],
  [1, ['Billy', 'Anby', 'Sunna'], 0],
  [2, ['Billy', 'Aria', 'Sunna'], 62],
  [2, ['Billy', 'Anby', 'Sunna'], 0],
  [3, ['Billy', 'Anby', 'Sunna'], 75],
  [5, ['Billy', 'Anby', 'NangongYu'], 100],
  [5, ['Aria'], 100],
  [5, ['Billy', 'Anby', 'Nicole'], 0],
])(
  'gives the whole squad ATK from Biggest Fan: Additional Ability Lv. %i, %j',
  (additionalAbility, keys, atk) => {
    const members = keys.map((key) => ({ key }))
    const without = bangbooSquad(undefined, members)
    const squad = bangbooSquad(
      { key: 'BiggestFan', additionalAbility },
      members
    )
    for (const key of keys)
      expect(gain(squad, without, key), key).toBeCloseTo(atk, 8)
  }
)

it('matches Biggest Fan’s Angels of Delusion requirement from HakushinData', () => {
  for (let level = 1; level <= 5; level++) {
    const expected = biggestFan.additionalAbility.angelsOfDelusion[level]
    const { missing } = bangbooReach(
      { key: 'BiggestFan', additionalAbility: level },
      ['Billy']
    )
    expect(missing).toEqual({
      faction: 'AngelsOfDelusion',
      count: expected,
      present: 0,
    })
  }
})

it('adds the ATK in combat, so a percentage doesn’t raise it', () => {
  const members: SquadMember[] = [
    { key: 'Aria', stats: [ownBuff.combat.atk_.add(0.5)] },
  ]
  const squad = bangbooSquad({ key: 'BiggestFan' }, members)
  expect(gain(squad, bangbooSquad(undefined, members), 'Aria')).toBeCloseTo(
    100,
    8
  )
})

it('counts the ATK for what reads it, like any other squad ATK buff', () => {
  const stats = [ownBuff.combat.atk.add(100)]
  const keys = ['Yixuan', 'Lucy', 'Aria'] as const
  const members = keys.map((key) => ({ key }))
  const squad = bangbooSquad({ key: 'BiggestFan' }, members)
  const same = bangbooSquad(
    undefined,
    keys.map((key) => ({ key, stats }))
  )
  // 30% of the ATK that a Rupture Agent gains becomes Sheer Force.
  const sheerForce = (from: typeof squad) =>
    from.calc
      .withTag({ src: 'Yixuan', dst: 'Yixuan' })
      .compute(own.final.sheerForce).val
  expect(
    sheerForce(squad) - sheerForce(bangbooSquad(undefined, members))
  ).toBeCloseTo(30, 8)
  // Lucy's guard boars inherit her ATK with the squad's buffs.
  for (const key of keys) {
    const { dmg } = squad.hits(key)
    expect(dmg.size).toBeGreaterThan(0)
    for (const [name, value] of same.hits(key).dmg)
      expect(dmg.get(name), name).toBeCloseTo(value, 6)
  }
})
