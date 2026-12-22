import { formulas } from '../testFormulas'
import { enemy, ownBuff, type TagMapNodeEntries } from '../util'
import { type CritMode, squad } from './testSquad'

const key = 'StarlightBilly' as const
type Formula = keyof (typeof formulas)[typeof key] & string

// Every listed formula, so also Daze and Anomaly Buildup
const all = Object.keys(formulas[key]) as Formula[]
const fullThrottle = 'BasicAttackFullThrottleStarlight_0:sheerDmg'
const ultimate = 'UltimateStarlightKnightFlyingKick_0:sheerDmg'
const m6Hits: Formula[] = [fullThrottle, ultimate]

type Options = {
  mindscape?: number
  stats?: TagMapNodeEntries
  extra?: TagMapNodeEntries
  critMode?: CritMode
}
const build = (
  conds: Record<string, number> = {},
  { mindscape = 6, stats = [], extra = [], critMode = 'nonCrit' }: Options = {}
) => squad([{ key, mindscape, conds, stats }, { key: 'Anby' }], extra, critMode)
type Build = ReturnType<typeof build>

/** Nothing but the two M6 hits changes */
function expectOthersUnchanged(on: Build, off: Build) {
  const others = all.filter((name) => !m6Hits.includes(name))
  for (const name of [
    'BasicAttackKnightsTechnique_3:sheerDmg',
    'EXSpecialAttackCoolWheelie_0:sheerDmg',
    'ChainAttackKnightsSwagger_0:sheerDmg',
    'DodgeCounterDuelKing_0:sheerDmg',
    'BasicAttackFullThrottleStarlight_0:dazeBuildup',
    'BasicAttackFullThrottleStarlight_0:anomBuildup',
    'UltimateStarlightKnightFlyingKick_0:dazeBuildup',
    'UltimateStarlightKnightFlyingKick_0:anomBuildup',
  ] satisfies Formula[]) {
    expect(others).toContain(name)
    expect(off.formula(key, name), name).toBeGreaterThan(0)
  }
  for (const name of others)
    expect(on.formula(key, name), name).toBeCloseTo(off.formula(key, name), 6)
}

// ZZZ 3.4 text, HakushinData c89ce79, character/1531.json#L1690. Expected
// values are the text's. Mindscape 5 has the same skill levels as Mindscape 6.
describe("Starlight - Billy M6's Sheer DMG", () => {
  it.each([
    ['alone', [], 1.18],
    ['next to a DMG Bonus', [ownBuff.combat.common_dmg_.add(0.3)], 1.18],
    [
      'next to other Sheer DMG',
      [ownBuff.combat.sheer_dmg_.add(0.2)],
      1.38 / 1.2,
    ],
  ])('raises only the two named skills, %s', (_, stats, ratio) => {
    const off = build({}, { mindscape: 5, stats })
    const on = build({}, { stats })
    for (const hit of m6Hits)
      expect(on.formula(key, hit) / off.formula(key, hit), hit).toBeCloseTo(
        ratio,
        8
      )
    expectOthersUnchanged(on, off)
  })
})

describe('Starlight - Billy: Brilliant Starlight', () => {
  /** How much DMG the stacks add to a hit */
  const added = (on: Build, off: Build, hit: Formula) =>
    on.formula(key, hit) - off.formula(key, hit)

  it.each([0, 1, 2])(
    'at %i stacks adds 100% of Sheer Force each, only to the two named skills',
    (brilliantStarlight) => {
      const off = build()
      const on = build({ brilliantStarlight })
      const sheerForce = off.final(key, 'sheerForce')
      expect(sheerForce).toBeGreaterThan(0)
      // 1.5 from Mindscape 2's DMG Bonus and 1.18 from Mindscape 6's Sheer DMG
      for (const hit of m6Hits)
        expect(added(on, off, hit), hit).toBeCloseTo(
          brilliantStarlight * sheerForce * 1.5 * 1.18,
          4
        )
      expectOthersUnchanged(on, off)
    }
  )

  it("applies the hit's CRIT, DMG Bonus, RES and Sheer DMG multipliers", () => {
    const options: Options = {
      critMode: 'crit',
      stats: [
        ownBuff.combat.crit_dmg_.add(0.2),
        ownBuff.combat.common_dmg_.add(0.3),
        ownBuff.combat.sheer_dmg_.add(0.2),
      ],
      extra: [enemy.common.res_.physical.add(0.2)],
    }
    const off = build({}, options)
    const on = build({ brilliantStarlight: 2 }, options)
    // CRIT 1 + 0.5 + 0.2, DMG Bonus 1 + 0.5 + 0.3, RES 1 - 0.2,
    // Sheer DMG 1 + 0.18 + 0.2
    for (const hit of m6Hits)
      expect(added(on, off, hit), hit).toBeCloseTo(
        2 * off.final(key, 'sheerForce') * 1.7 * 1.8 * 0.8 * 1.38,
        4
      )
  })

  it("grows with a teammate's Sheer Force buff", () => {
    const withPan = (meridian_flow: number, brilliantStarlight: number) =>
      squad(
        [
          { key, mindscape: 6, conds: { brilliantStarlight } },
          { key: 'PanYinhu', conds: { meridian_flow } },
        ],
        [],
        'nonCrit'
      )
    const [plain, buffed] = [withPan(0, 0), withPan(1, 0)]
    const gained =
      buffed.final(key, 'sheerForce') - plain.final(key, 'sheerForce')
    expect(gained).toBeGreaterThan(0)
    // The buff only exists in combat
    expect(buffed.initial(key, 'sheerForce')).toBeCloseTo(
      plain.initial(key, 'sheerForce')
    )
    for (const hit of m6Hits)
      expect(
        added(withPan(1, 2), buffed, hit) - added(withPan(0, 2), plain, hit),
        hit
      ).toBeCloseTo(2 * gained * 1.5 * 1.18, 4)
  })

  it('does nothing below Mindscape 6, even with a saved setting', () => {
    const off = build({}, { mindscape: 5 })
    const on = build({ brilliantStarlight: 2 }, { mindscape: 5 })
    for (const name of all)
      expect(on.formula(key, name), name).toBeCloseTo(off.formula(key, name), 6)
  })
})
