import { describe, expect, it } from 'vitest'
import { squad } from './testSquad'

const key = 'Grace'

/** How much full Zap stacks multiply a hit's DMG */
function zapGain(hit: string, build: { mindscape: number; potential: number }) {
  const value = (fullZap: number) =>
    squad([{ key, ...build, conds: { fullZap } }]).formula(
      key,
      `${hit}:standardDmg`
    )
  return value(1) / value(0)
}

const special = 'SpecialAttackObstructionRemoval_0'
const exSpecial = 'EXSpecialAttackSuperchargedObstructionRemoval_0'
const cycle = 'SpecialAttackObstructionRemovalCycle_0'
const pulse = 'PulseGrenadeMultiplier_0'
const vortex = 'VortexClusterGrenadeBaseMultiplier_0'

// ZZZ 3.4, HakushinData c89ce79, character/1181.json:1615: "tossing an extra
// grenade and increasing each grenade's DMG to 200%". The rows without it have
// one grenade (1181005) and two (1181006 * 2). M6 logs in #481: 4 hits at 200%
// for the Special (2 per grenade) and 9 for the EX Special (3 per grenade).
describe('Grace’s Mindscape 6 with full Zap stacks', () => {
  it.each([0, 1])(
    'throws two Special and three EX Special grenades with double DMG at Potential Lv. %i',
    (potential) => {
      const build = { mindscape: 6, potential }
      expect(zapGain(special, build)).toBeCloseTo((2 * 2) / 1, 8)
      expect(zapGain(exSpecial, build)).toBeCloseTo((3 * 2) / 2, 8)
    }
  )

  // In those logs Vortex and Pulse stay at their own multipliers
  it('leaves Cycle, Pulse and Vortex Cluster Grenade alone', () => {
    const build = { mindscape: 6, potential: 1 }
    for (const hit of [cycle, pulse])
      expect(zapGain(hit, build), hit).toBeCloseTo(1, 8)
    // Only thrown with full Zap, so compare with Mindscape 5, which has the
    // same skill levels
    const vortexDmg = (mindscape: number) =>
      squad([{ key, mindscape, potential: 1, conds: { fullZap: 1 } }]).formula(
        key,
        `${vortex}:standardDmg`
      )
    expect(vortexDmg(5)).toBeGreaterThan(0)
    expect(vortexDmg(6)).toBeCloseTo(vortexDmg(5), 8)
  })

  it.each([0, 1])(
    'does nothing below Mindscape 6 at Potential Lv. %i',
    (potential) => {
      const build = { mindscape: 5, potential }
      const hits = potential
        ? [special, exSpecial, cycle, pulse]
        : [special, exSpecial]
      for (const hit of hits) expect(zapGain(hit, build), hit).toBeCloseTo(1, 8)
    }
  )
})
