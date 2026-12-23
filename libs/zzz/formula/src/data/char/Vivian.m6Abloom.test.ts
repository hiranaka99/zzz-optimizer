import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { describe, expect, it } from 'vitest'
import { listedTargetValue } from './listedTargetValue'
import { type SquadMember, squadCalculator } from './testSquad'

const key: CharacterKey = 'Vivian'
const core = 'coreAbloomDmg'
const m6 = 'm6_guard_feather_abloom_dmg'

/** One Agent per attribute an Attribute Anomaly can have */
const attributes = [key, 'Grace', 'Burnice', 'Piper', 'Miyabi', 'Roxy'] as const

/** Reads a hit of Vivian or Piper, or of the given teammate */
function damage(
  feathers: number,
  build: Omit<SquadMember, 'key'> = {},
  mate: CharacterKey = 'Piper'
) {
  const calc = squadCalculator(
    [
      {
        key,
        mindscape: 6,
        ...build,
        conds: { abloom: 1, guard_feathers_consumed: feathers, ...build.conds },
      },
      ...(mate === key ? [] : [{ key: mate }]),
    ],
    [],
    'nonCrit'
  )
  return (member: CharacterKey, name: string) =>
    listedTargetValue(calc, member, name)
}

// HakushinData c89ce79, character/1331.json:1866: "consuming a maximum of 5
// Guard Feathers to increase the DMG up to a maximum of 5 times the original".
// The game multiplies the Core Passive's ratio by the number consumed.
describe('Vivian’s Mindscape 6 Abloom', () => {
  it.each(attributes)(
    'deals the Core Passive Abloom once per Guard Feather from the Anomaly of %s',
    (member) => {
      for (const feathers of [1, 2, 3, 4, 5]) {
        const dmg = damage(feathers, { potential: 6 }, member)
        expect(dmg(member, core)).toBeGreaterThan(0)
        expect(dmg(member, m6) / dmg(member, core), `${feathers}`).toBeCloseTo(
          feathers,
          8
        )
      }
    }
  )

  // Text shares per 10 AP at Core F, 118 AP, M2's 130% and 15% RES ignore, and
  // the Potential's 65%: character/1331.json:1718, :1841 and :1966
  it.each([
    [0, 1],
    [6, 1.65],
  ])(
    'has M2’s multiplier and RES ignore and Potential Lv. %i’s bonus',
    (potential, bonus) => {
      const dmg = damage(5, { potential })
      expect(dmg('Piper', m6) / dmg('Piper', 'anomalyDmgInst')).toBeCloseTo(
        5 * 0.0075 * 11.8 * 1.3 * 1.15 * bonus,
        8
      )
    }
  )

  it('isn’t triggered without a Guard Feather or below Mindscape 6', () => {
    for (const locked of [damage(0), damage(5, { mindscape: 5 })])
      for (const member of [key, 'Piper'] as const) {
        expect(locked(member, core)).toBeGreaterThan(0)
        expect(() => locked(member, m6)).toThrow('Missing Optimize target')
      }
  })

  it('doesn’t depend on the Core Passive Abloom, or change other hits', () => {
    const both = damage(5)
    const alone = damage(5, { conds: { abloom: 0 } })
    const without = damage(0)
    expect(() => alone('Piper', core)).toThrow('Missing Optimize target')
    for (const member of [key, 'Piper'] as const) {
      expect(alone(member, m6)).toBe(both(member, m6))
      for (const name of [core, 'anomalyDmgInst'])
        expect(both(member, name), name).toBe(without(member, name))
    }
  })
})
