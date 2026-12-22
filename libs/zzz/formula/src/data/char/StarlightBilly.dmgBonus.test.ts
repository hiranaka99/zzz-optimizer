import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { formulas } from '../testFormulas'
import { ownBuff, type TagMapNodeEntries } from '../util'
import { type CritMode, squad } from './testSquad'

const key = 'StarlightBilly' as const
type Hit = keyof (typeof formulas)[typeof key] & string

const hits = Object.keys(formulas[key]).filter((name) =>
  name.endsWith(':sheerDmg')
) as Hit[]
const teammateHit = 'BasicAttackThunderbolt_0:standardDmg'

const fullThrottle = 'BasicAttackFullThrottleStarlight_0:sheerDmg'
const coolWheelie = 'EXSpecialAttackCoolWheelie_0:sheerDmg'
const highTraction = 'EXSpecialAttackHighTractionWheels_0:sheerDmg'
const rockingFootwork = 'EXSpecialAttackRockingFootwork_0:sheerDmg'
const chain = 'ChainAttackKnightsSwagger_0:sheerDmg'
const ultimate = 'UltimateStarlightKnightFlyingKick_0:sheerDmg'
const starlightHits: Hit[] = [
  fullThrottle,
  coolWheelie,
  highTraction,
  rockingFootwork,
  chain,
  ultimate,
]

/** Starlight - Billy and a teammate, Anby (Stun) by default */
const build = (
  conds: Record<string, number> = {},
  {
    mindscape = 0,
    teammate = 'Anby',
    stats = [],
    critMode = 'nonCrit',
  }: {
    mindscape?: number
    teammate?: CharacterKey
    stats?: TagMapNodeEntries
    critMode?: CritMode
  } = {}
) => squad([{ key, mindscape, conds, stats }, { key: teammate }], [], critMode)
type Build = ReturnType<typeof build>

/**
 * The named hits deal `ratio` times as much DMG, and no other hit of Billy's
 * changes. Those include Knight's Technique and both Dodge Counters.
 */
function expectRaised(on: Build, off: Build, raised: Hit[], ratio: number) {
  let unchanged = 0
  for (const hit of hits) {
    const plain = off.formula(key, hit)
    if (raised.includes(hit)) expect(plain, hit).toBeGreaterThan(0)
    if (!plain) continue
    const expected = raised.includes(hit) ? ratio : 1
    expect(on.formula(key, hit) / plain, hit).toBeCloseTo(expected, 6)
    if (expected === 1) unchanged++
  }
  // 4 Knight's Technique, 2 Dodge Counters, and other attacks
  expect(unchanged).toBeGreaterThan(6)
}

// ZZZ 3.4 text, HakushinData c89ce79, character/1531.json:1580 (Additional
// Ability) and :1690 (Mindscapes). Expected values are the text's.
describe('Starlight - Billy: Starlight stacks', () => {
  it.each([
    [0, 1],
    [1, 1.2],
    [2, 1.4],
  ])('at %i stacks multiplies the named skills by %f', (starlight, ratio) => {
    const [off, on] = [build(), build({ starlight })]
    expectRaised(on, off, starlightHits, ratio)
    expect(off.formula('Anby', teammateHit)).toBeGreaterThan(0)
    expect(on.formula('Anby', teammateHit)).toBeCloseTo(
      off.formula('Anby', teammateHit)
    )
  })

  it.each([
    ['Stun', 'Anby', 1.4],
    ['Defense', 'Ben', 1.4],
    ['Support', 'Nicole', 1.4],
    ['Attack', 'Nekomata', 1],
    ['Anomaly', 'Grace', 1],
    ['Rupture', 'Yixuan', 1],
  ] as const)('with a teammate of specialty %s', (_, teammate, ratio) => {
    expectRaised(
      build({ starlight: 2 }, { teammate }),
      build({}, { teammate }),
      starlightHits,
      ratio
    )
  })

  it('does nothing without a teammate', () => {
    const alone = (starlight: number) => squad([{ key, conds: { starlight } }])
    expectRaised(alone(2), alone(0), starlightHits, 1)
  })

  it('adds to other DMG Bonuses', () => {
    const stats = [ownBuff.combat.common_dmg_.add(0.3)]
    expectRaised(
      build({ starlight: 2 }, { stats }),
      build({}, { stats }),
      starlightHits,
      1.7 / 1.3
    )
  })
})

describe('Starlight - Billy: Mindscape 2', () => {
  const m2Hits: Hit[] = [fullThrottle, coolWheelie, ultimate]

  it('raises only the three named skills by 50% DMG', () => {
    expectRaised(build({}, { mindscape: 2 }), build(), m2Hits, 1.5)
  })

  it('adds to the Starlight DMG Bonus', () => {
    const off = build()
    const on = build({ starlight: 2 }, { mindscape: 2 })
    for (const hit of starlightHits)
      expect(on.formula(key, hit) / off.formula(key, hit), hit).toBeCloseTo(
        m2Hits.includes(hit) ? 1.9 : 1.4,
        6
      )
  })

  it('gives a Turbocharged Cool Wheelie, and no other hit, 50% CRIT DMG', () => {
    const conds = { turbocharged: 1 }
    const crit = { mindscape: 2, critMode: 'crit' } as const
    const off = build({}, crit)
    const on = build(conds, crit)
    // From the 50% CRIT DMG every Agent starts with, to 100%
    expect(off.final(key, 'crit_dmg_')).toBeCloseTo(0.5)
    expectRaised(on, off, [coolWheelie], 2 / 1.5)
    expect(on.final(key, 'crit_dmg_')).toBeCloseTo(0.5)
    // It isn't a DMG Bonus
    expectRaised(
      build(conds, { mindscape: 2 }),
      build({}, { mindscape: 2 }),
      [],
      1
    )
  })

  it('does nothing below Mindscape 2', () => {
    const crit = { mindscape: 1, critMode: 'crit' } as const
    expectRaised(
      build({ turbocharged: 1 }, crit),
      build({}, { ...crit, mindscape: 0 }),
      [],
      1
    )
  })
})
