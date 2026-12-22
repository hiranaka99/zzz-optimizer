import { describe, expect, it } from 'vitest'
import { Yanagi } from '../../meta'
import { ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Yanagi'
const disorder = 'disorderDmgInst_electric'

const { list: modes } = Yanagi.conditionals.polarityDisorder
type Mode = (typeof modes)[number]
type Setup = { mindscape?: number; thrusts?: number }

/**
 * Splits a Polarity Disorder into its two parts, from its ratio to the original
 * Disorder at two Anomaly Proficiency values:
 * - `share`: the part of the original Disorder
 * - `anomProf_`: the flat part, as a multiple of Yanagi's Anomaly Proficiency
 */
function parts(mode: Mode, { mindscape = 0, thrusts = 0 }: Setup) {
  const at = (addedAnomProf: number) => {
    const stats = [ownBuff.initial.anomProf.add(addedAnomProf)]
    // 0 is the original Disorder, and the list starts at 1
    const build = (polarityDisorder: number) =>
      squad([{ key, mindscape, stats, conds: { polarityDisorder, thrusts } }])
    const polarity = build(modes.indexOf(mode) + 1)
    return {
      anomProf: polarity.final(key, 'anomProf'),
      atk: polarity.final(key, 'atk'),
      dmg: polarity.formula(key, disorder),
      ratio: polarity.formula(key, disorder) / build(0).formula(key, disorder),
    }
  }
  const low = at(0)
  const high = at(200)
  const slope = (high.ratio - low.ratio) / (high.anomProf - low.anomProf)
  return {
    dmg: low.dmg,
    share: low.ratio - slope * low.anomProf,
    // Shock's Disorder with no time passed: 450% + 10s x 125% of ATK, as
    // tested in char.test.ts under 'Disorder DMG'
    anomProf_: slope * 17 * low.atk,
  }
}

// "This deals DMG equal to 15% of the original Disorder effect plus an
// additional {5 + 2.25 x skill level} of Yanagi's Anomaly Proficiency":
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1221.json#L1173
describe("Yanagi's Ultimate Polarity Disorder", () => {
  // Skill 11, raised to 13 by M3 and to 15 by M5:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1221.json#L1755
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1221.json#L1767
  it.each([
    { mindscape: 0, thrusts: 0, anomProf_: 29.75 },
    { mindscape: 2, thrusts: 0, anomProf_: 29.75 },
    { mindscape: 2, thrusts: 2, anomProf_: 29.75 },
    { mindscape: 3, thrusts: 2, anomProf_: 34.25 },
    { mindscape: 6, thrusts: 0, anomProf_: 38.75 },
    { mindscape: 6, thrusts: 4, anomProf_: 38.75 },
  ])(
    'at M$mindscape with $thrusts thrusts, deals 15% of the Disorder and $anomProf_ x AP',
    ({ anomProf_, ...setup }) => {
      const result = parts('ult', setup)
      expect(result.share).toBeCloseTo(0.15, 8)
      expect(result.anomProf_).toBeCloseTo(anomProf_, 6)
    }
  )

  it.each([0, 2, 6])('at M%i, ignores the thrusts', (mindscape) => {
    const { dmg } = parts('ult', { mindscape })
    expect(dmg).toBeGreaterThan(0)
    for (const thrusts of [1, 2, 3, 4])
      expect(parts('ult', { mindscape, thrusts }).dmg).toBe(dmg)
  })
})

// 15% of the Disorder, or from M2 20% plus 15% per additional thrust, up to 2:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1221.json#L971
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1221.json#L1749
// M6 raises the limit to 4 thrusts:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1221.json#L1773
describe("Yanagi's EX Special Polarity Disorder", () => {
  it.each([
    { mindscape: 0, thrusts: 0, share: 0.15, anomProf_: 29.75 },
    { mindscape: 1, thrusts: 4, share: 0.15, anomProf_: 29.75 },
    { mindscape: 2, thrusts: 0, share: 0.2, anomProf_: 29.75 },
    { mindscape: 2, thrusts: 1, share: 0.35, anomProf_: 29.75 },
    { mindscape: 2, thrusts: 2, share: 0.5, anomProf_: 29.75 },
    { mindscape: 2, thrusts: 4, share: 0.5, anomProf_: 29.75 },
    { mindscape: 5, thrusts: 4, share: 0.5, anomProf_: 38.75 },
    { mindscape: 6, thrusts: 0, share: 0.2, anomProf_: 38.75 },
    { mindscape: 6, thrusts: 3, share: 0.65, anomProf_: 38.75 },
    { mindscape: 6, thrusts: 4, share: 0.8, anomProf_: 38.75 },
  ])(
    'at M$mindscape with $thrusts thrusts, deals $share of the Disorder and $anomProf_ x AP',
    ({ share, anomProf_, ...setup }) => {
      const result = parts('exSpecial', setup)
      expect(result.share).toBeCloseTo(share, 8)
      expect(result.anomProf_).toBeCloseTo(anomProf_, 6)
    }
  )
})
