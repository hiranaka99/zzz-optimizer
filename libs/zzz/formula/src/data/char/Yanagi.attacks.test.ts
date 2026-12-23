import { ownBuff, type TagMapNodeEntries } from '../util'
import { squad } from './testSquad'

const key = 'Yanagi'

// "While the state is active, EX Special Attack DMG increases by 20%.", from
// Mindscape 6:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1221.json#L1773
// The state itself exists from Mindscape 0:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1221.json#L971
it.each([
  { mindscape: 0, dmg_: 0 },
  { mindscape: 5, dmg_: 0 },
  { mindscape: 6, dmg_: 0.2 },
])(
  'adds $dmg_ DMG Bonus to EX Special Attack: Gekka Ruten in Shinrabanshou at M$mindscape',
  ({ mindscape, dmg_ }) => {
    const damage = (
      hit: 0 | 1,
      shinrabanshou: number,
      otherDmg_: number
    ): number =>
      squad([
        {
          key,
          mindscape,
          stats: [ownBuff.combat.common_dmg_.add(otherDmg_)],
          conds: { shinrabanshou },
        },
      ]).formula(key, `EXSpecialAttackGekkaRuten_${hit}:standardDmg`)

    for (const hit of [0, 1] as const) {
      expect(damage(hit, 0, 0), `hit ${hit}`).toBeGreaterThan(0)
      // It adds to other DMG Bonus instead of multiplying it
      for (const other of [0, 0.6])
        expect(
          damage(hit, 1, other) / damage(hit, 0, other),
          `hit ${hit} with ${other} other DMG Bonus`
        ).toBeCloseTo((1 + other + dmg_) / (1 + other), 6)
    }
  }
)

// "Slashes enemies in front, dealing Physical DMG.", with no rule that counts it
// as a Basic Attack:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1221.json#L821-L822
describe('Dash Attack: Fleeting Flight', () => {
  const damage = (stats: TagMapNodeEntries = []) =>
    squad([{ key, stats }]).formula(
      key,
      'DashAttackFleetingFlight_0:standardDmg'
    )

  it.each([
    {
      bonus: 'Dash Attack',
      stats: ownBuff.combat.dmg_.addWithDmgType('dash', 0.5),
      multiplier: 1.5,
    },
    {
      bonus: 'Basic Attack',
      stats: ownBuff.combat.dmg_.addWithDmgType('basic', 0.5),
      multiplier: 1,
    },
    {
      bonus: 'Physical',
      stats: [ownBuff.combat.dmg_.physical.add(0.5)],
      multiplier: 1.5,
    },
    {
      bonus: 'Electric',
      stats: [ownBuff.combat.dmg_.electric.add(0.5)],
      multiplier: 1,
    },
  ])(
    'deals $multiplier times its DMG with +50% $bonus DMG Bonus',
    ({ stats, multiplier }) => {
      expect(damage()).toBeGreaterThan(0)
      expect(damage(stats) / damage()).toBeCloseTo(multiplier, 6)
    }
  )

  it('scales with ATK', () => {
    const atk = [ownBuff.combat.atk.add(1000)]
    const finalAtk = (stats: TagMapNodeEntries = []) =>
      squad([{ key, stats }]).final(key, 'atk')
    expect(finalAtk(atk)).toBeGreaterThan(finalAtk())
    expect(damage(atk) / damage()).toBeCloseTo(finalAtk(atk) / finalAtk(), 6)
  })
})
