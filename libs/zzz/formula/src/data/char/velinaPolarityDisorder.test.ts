import { expect, it } from 'vitest'
import { conditionalEntries, own, ownBuff } from '../..'
import { listedTargetValue } from './listedTargetValue'
import { squadCalculator } from './testSquad'

// #276: Tea Party on Yanagi's EX Polarity Disorder was ruled out by
// paired M0 captures that varied Velina's ATK.
// https://github.com/hiranaka99/zzz-optimizer/issues/276#issuecomment-7871838914
type Options = {
  /** Flat ATK on Velina, who contributed the Wind buildup */
  velinaAtk?: number
  /** Flat AP on Yanagi, who triggers the Polarity Disorder */
  yanagiAp?: number
}

function squad({ velinaAtk = 0, yanagiAp = 0 }: Options = {}) {
  const calc = squadCalculator(
    [
      {
        key: 'Velina',
        stats: [ownBuff.combat.atk.add(velinaAtk)],
      },
      {
        key: 'Yanagi',
        // Special 12 as in the captures: 5 + 2.25 × 12 = 32× Yanagi's AP.
        skills: { special: 12 },
        stats: [ownBuff.combat.anomProf.add(yanagiAp)],
        // 1 selects the EX Special version of Polarity Disorder.
        conds: { exSpecial_used: 1, polarityDisorder: 1 },
      },
    ],
    [conditionalEntries('anomaly', 'Velina', null)('windswept', 1)],
    'nonCrit'
  )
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
