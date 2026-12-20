import { beforeAll, expect, it } from 'vitest'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  loadFormulaSheets,
  own,
  ownBuff,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '../..'
import { Velina, Yanagi } from '../../meta'
import { listedTargetValue } from './listedTargetValue'

// #276: Yanagi's EX Polarity Disorder on Velina's Windswept. Tea Party,
// M1's Wind RES ignore and M6's stored Windswept bonus reach Windswept but
// not the Wind Polarity Disorder.
// - Tea Party: measured by paired M0 captures that varied Velina's ATK.
//   https://github.com/hiranaka99/zzz-optimizer/issues/276#issuecomment-7871838914
// - M1: inferred. An M0 capture showed the Disorder fails the same Wind
//   filter that M1 uses.
// - M6: inferred from the dump's Wind check. No M6 store was measured.
//   https://github.com/hiranaka99/zzz-optimizer/issues/276#issuecomment-7885215317
const members = ['Velina', 'Yanagi'] as const

beforeAll(async () => {
  await loadFormulaSheets(members, [])
})

type Options = {
  mindscape?: number
  /** Flat ATK on Velina, who contributed the Wind buildup */
  velinaAtk?: number
  /** Flat AP on Yanagi, who triggers the Polarity Disorder */
  yanagiAp?: number
  /** Velina M6: seconds left on the previous Windswept */
  previousWindsweptSeconds?: number
}

const yanagiCondition = conditionalEntries('Yanagi', 'Yanagi', null)

function squad({
  mindscape = 0,
  velinaAtk = 0,
  yanagiAp = 0,
  previousWindsweptSeconds,
}: Options = {}) {
  const calc = zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((key) =>
      withMember(
        key,
        ...charTagMapNodeEntries({
          key,
          level: 60,
          promotion: 5,
          potential: 0,
          core: 6,
          basic: 1,
          dodge: 1,
          // Special 12 as in the captures: 5 + 2.25 × 12 = 32× Yanagi's AP.
          special: 12,
          assist: 1,
          chain: 1,
          mindscape: key === 'Velina' ? mindscape : 0,
        })
      )
    ),
    ...withMember('Velina', ownBuff.combat.atk.add(velinaAtk)),
    ...withMember('Yanagi', ownBuff.combat.anomProf.add(yanagiAp)),
    own.common.critMode.add('nonCrit'),
    // Synthetic enemy: the assertions use ratios and differences, and 30%
    // Wind RES makes M1's ignore visible on Windswept.
    enemy.common.def.add(953),
    enemy.common.unstun_.add(1),
    enemy.common.res_.wind.add(0.3),
    conditionalEntries('anomaly', 'Velina', null)('windswept', 1),
    yanagiCondition(Yanagi.conditionals.exSpecial_used.name, 1),
    // 1 selects the EX Special version of Polarity Disorder.
    yanagiCondition(Yanagi.conditionals.polarityDisorder.name, 1),
    ...(previousWindsweptSeconds === undefined
      ? []
      : [
          conditionalEntries(
            'Velina',
            'Velina',
            null
          )(
            Velina.conditionals.previousWindsweptSeconds.name,
            previousWindsweptSeconds
          ),
        ]),
  ])
  return {
    atk: calc.withTag({ src: 'Velina', dst: 'Velina' }).compute(own.final.atk)
      .val,
    windswept: listedTargetValue(calc, 'Velina', 'anomalyDmgInst'),
    polarity: listedTargetValue(calc, 'Velina', 'disorderDmgInst_wind'),
  }
}

// Windswept 12.5×, Wind Disorder 1× + Yanagi Core F 250%, EX share 15%.
// Tea Party's ×1.10 applies to Windswept alone.
const windsweptMv = 12.5
const teaParty = 1.1
const disorderShare = (1 + 2.5) * 0.15

it('keeps Tea Party off the Wind Polarity Disorder share of Velina’s ATK', () => {
  const base = squad()
  const buffed = squad({ velinaAtk: 500 })
  const windsweptGain = buffed.windswept - base.windswept
  const polarityGain = buffed.polarity - base.polarity
  expect(windsweptGain).toBeGreaterThan(0)
  expect(polarityGain / windsweptGain).toBeCloseTo(
    disorderShare / (windsweptMv * teaParty),
    8
  )
  // Captured differences: Windswept +59,013, each EX Disorder +2,253.
  // Tea Party on the Disorder share would predict +2,478.55.
  expect((59013 * polarityGain) / windsweptGain).toBeCloseTo(2253, 0)
})

it('keeps Tea Party off the AP term Yanagi adds to Wind Polarity Disorder', () => {
  const base = squad()
  const buffed = squad({ yanagiAp: 25 })
  expect(buffed.windswept).toBe(base.windswept)
  // Shared multiplier per point of Velina's ATK, without Tea Party
  const sharedPerAtk = base.windswept / (base.atk * windsweptMv * teaParty)
  // A W1 Fusion Compiler stack: 25 AP × 32 = 800 before shared multipliers
  expect((buffed.polarity - base.polarity) / sharedPerAtk).toBeCloseTo(800, 6)
})

it('keeps Velina M1’s Wind RES ignore off Wind Polarity Disorder', () => {
  const m0 = squad()
  const m1 = squad({ mindscape: 1 })
  // 30% Wind RES gives a 0.70 multiplier before M1 and 0.90 after it.
  expect(m1.windswept / m0.windswept).toBeCloseTo(0.9 / 0.7, 6)
  expect(m1.polarity).toBeGreaterThan(0)
  expect(m1.polarity).toBe(m0.polarity)
})

it('keeps Velina M6’s stored Windswept bonus off Wind Polarity Disorder', () => {
  const fresh = squad({ mindscape: 6, previousWindsweptSeconds: 0 })
  const stored = squad({ mindscape: 6, previousWindsweptSeconds: 16 })
  // M2 raises Tea Party to 25% (pinned in velinaWindswept.test.ts), and
  // M6 adds its 40% cap to the same bonus.
  expect(stored.windswept / fresh.windswept).toBeCloseTo(1.65 / 1.25, 6)
  expect(stored.polarity).toBeGreaterThan(0)
  expect(stored.polarity).toBe(fresh.polarity)
})
