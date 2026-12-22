import { own, ownBuff } from '../util'
import {
  expectEnhancedFlatDmg,
  expectExistingResultsUnchanged,
} from './testEnhancedAttacks'
import { type SquadMember, squad } from './testSquad'

const key = 'Soldier0Anby'
const thirdHit = 'BasicAttackPenetratingShock_2'
const boundary = 'SpecialAttackAzureFlashBoundary_0'
const dimensions = ['anomBuildup', 'dazeBuildup', 'standardDmg']

/** Soldier 0 - Anby against a Silver Star target, with a Stun Agent */
const anby = (
  build: Omit<SquadMember, 'key'> = {},
  critMode: 'crit' | 'nonCrit' = 'nonCrit',
  mates: SquadMember[] = [{ key: 'Koleda' }]
) =>
  squad(
    [{ key, conds: { markedWithSilverStar: 1 }, ...build }, ...mates],
    [],
    critMode
  )

// ZZZ 3.4, HakushinData c89ce79, character/1381.json, Basic Attack: Penetrating
// Shock: 1381003 at Potential Lv. 0 and 1381022 from Lv. 1.
it.each([
  [0, 1, 0.801, 0.719, 0.6527],
  [0, 11, 1.531, 1.049, 0.6527],
  [1, 1, 1.001, 0.77, 0.6999],
  [1, 11, 1.911, 1.12, 0.6999],
  [6, 11, 1.911, 1.12, 0.6999],
])(
  'at Potential Lv. %i and Basic Attack Lv. %i uses that version of the 3rd hit',
  (potential, basic, dmg, daze, buildup) => {
    const { formula, final } = anby({ potential, skills: { basic } })
    // The reference hit uses 150% ATK with the same enemy factors.
    expect(formula(key, `${thirdHit}:standardDmg`)).toBeCloseTo(
      (formula(key, 'standardDmgInst') * dmg) / 1.5
    )
    expect(formula(key, `${thirdHit}:dazeBuildup`)).toBeCloseTo(
      final(key, 'impact') * daze
    )
    expect(formula(key, `${thirdHit}:anomBuildup`)).toBeCloseTo(
      buildup * (final(key, 'anomMas') / 100)
    )
  }
)

/** The dimensions listed for each of `hits` that is listed at all */
function listed(result: ReturnType<typeof anby>, hits: string[]) {
  const reads = result.calc
    .withTag({ src: key, dst: key })
    .listFormulas(own.listing.formulas)
  return Object.fromEntries(
    hits.flatMap((hit) => {
      const dims = reads.flatMap(({ tag }) => (tag.name === hit ? tag.q! : []))
      return dims.length ? [[hit, dims.sort()]] : []
    })
  )
}

/** The share of her CRIT DMG that a hit's CRIT DMG gains on top of her own */
function critDmgShare(
  hit: Parameters<ReturnType<typeof anby>['formula']>[1],
  build: Omit<SquadMember, 'key'>
) {
  const crit = anby(build, 'crit')
  const multiplier = crit.formula(key, hit) / anby(build).formula(key, hit)
  return (multiplier - 1) / crit.final(key, 'crit_dmg_') - 1
}

// HakushinData c89ce79, character/1381.json, Core Passive: Voltage Gap at Lv. 7:
// 30%, and 5% more from Potential Lv. 1. Her M6 hit is always an Aftershock.
it.each([
  [0, 0.3],
  [1, 0.35],
  [6, 0.35],
])(
  'at Potential Lv. %i Aftershocks gain %f of her CRIT DMG from Silver Star',
  (potential, share) => {
    expect(
      critDmgShare('m6_additional_dmg', { potential, mindscape: 6 })
    ).toBeCloseTo(share)
  }
)

// HakushinData c89ce79, character/1381.json, Additional Ability: Voltage Surge:
// from Potential Lv. 1 both count as Aftershocks, if the squad has another Stun
// or Support Agent (Koleda or Nicole, not Piper).
describe.each([
  'ChainAttackLeapingThunderstrike',
  'UltimateVoidstrike',
] as const)('%s', (ability) => {
  const [normal, aftershock] = [
    `${ability}_0`,
    `${ability}_aftershock0`,
  ] as const

  it.each([
    [0, 'Koleda', false],
    [0, 'Nicole', false],
    [0, 'Piper', false],
    [0, undefined, false],
    [1, 'Koleda', true],
    [1, 'Nicole', true],
    [1, 'Piper', false],
    [1, undefined, false],
    [6, 'Koleda', true],
    [6, undefined, false],
  ] as const)(
    'at Potential Lv. %i with %s is an Aftershock: %s',
    (potential, mate, isAftershock) => {
      const [active, inactive] = isAftershock
        ? [aftershock, normal]
        : [normal, aftershock]
      const mates = mate ? [{ key: mate }] : []
      const result = anby({ potential }, 'nonCrit', mates)
      expect(listed(result, [normal, aftershock])).toEqual({
        [active]: dimensions,
      })
      for (const q of ['anomBuildup', 'dazeBuildup', 'standardDmg'] as const) {
        expect(result.formula(key, `${active}:${q}`), q).toBeGreaterThan(0)
        expect(result.formula(key, `${inactive}:${q}`), q).toBe(0)
      }
    }
  )

  it.each([
    [0, 0, normal],
    [1, 1, aftershock],
    [6, 1, aftershock],
  ])(
    'at Potential Lv. %i takes %i× Aftershock DMG Bonus and CRIT DMG share',
    (potential, applied, hit) => {
      const dmg = (stats: SquadMember['stats'] = []) =>
        anby({ potential, stats }).formula(key, `${hit}:standardDmg`)
      const { dmg_, common_dmg_ } = ownBuff.combat
      const gain = dmg(dmg_.addWithDmgType('aftershock', 0.5)) - dmg()
      const generalGain = dmg([common_dmg_.add(0.5)]) - dmg()
      expect(gain / generalGain).toBeCloseTo(applied)
      expect(critDmgShare(`${hit}:standardDmg`, { potential })).toBeCloseTo(
        applied * 0.35
      )
    }
  )
})

// HakushinData c89ce79, character/1381.json, Special Attack: Azure Flash -
// Boundary: only at Potential 138100-138105. Skill 1381023 at Lv. 11.
it.each([0, 1, 6])(
  'has Azure Flash - Boundary only from Potential Lv. 1 (Lv. %i)',
  (potential) => {
    const result = anby({ potential })
    const unlocked = potential ? 1 : 0
    expect(listed(result, [boundary])).toEqual(
      unlocked ? { [boundary]: dimensions } : {}
    )
    expect(result.formula(key, `${boundary}:dazeBuildup`)).toBeCloseTo(
      result.final(key, 'impact') * 1.394 * unlocked
    )
    expect(result.formula(key, `${boundary}:anomBuildup`)).toBeCloseTo(
      0.8666 * (result.final(key, 'anomMas') / 100) * unlocked
    )
    // Without her own Aftershock DMG Bonus, which needs a squad
    const solo = anby({ potential }, 'nonCrit', [])
    expect(solo.formula(key, `${boundary}:standardDmg`)).toBeCloseTo(
      (solo.formula(key, 'standardDmgInst') * 4.764 * unlocked) / 1.5
    )
  }
)

it('takes flat DMG on Boundary once, and only when unlocked', () => {
  expectEnhancedFlatDmg(key, [boundary])
})

it('leaves her other results unchanged without a squad or Silver Star', () => {
  const [locked, unlocked] = [0, 1].map((potential) =>
    squad([{ key, potential }])
  )
  expectExistingResultsUnchanged(key, locked, unlocked, [boundary, thirdHit])
})
