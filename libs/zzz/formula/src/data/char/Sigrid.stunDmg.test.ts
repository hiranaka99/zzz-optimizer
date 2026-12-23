import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import { conditionalEntries } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { squadCalculator } from './testSquad'

// "When Sigrid hits a Stunned enemy while in Aerial Patrol Spear" (3.4
// HakushinData c89ce79, character/1591.json) raises the Stun DMG Multiplier by
// 20%. The game does it in `OnHitOther` only, which we read as direct hits only
// (an inference, see libs/zzz/docs/res-and-def-ignore.md):
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Sigrid_UniqueSkill.json#L2696-L2719
const key = 'Sigrid'
const members = [key, 'Roxy'] as const

/** What Aerial Patrol Spear gains on a hit of Sigrid's squad with Roxy (Wind) */
function gain(stunned: number) {
  const build = (aerialPatrolSpear: number) =>
    squadCalculator(
      [{ key, conds: { aerialPatrolSpear } }, { key: 'Roxy' }],
      [
        conditionalEntries('anomaly', 'Roxy', null)('windswept', 1),
        ...members.map((member) =>
          conditionalEntries('enemy', member, null)('isStunned', stunned)
        ),
      ]
    )
  const off = build(0)
  const on = build(1)
  return (member: CharacterKey, name: string) => {
    const before = listedTargetValue(off, member, name)
    expect(before, `${member} ${name}`).toBeGreaterThan(0)
    return listedTargetValue(on, member, name) / before
  }
}

it.each([
  [0, 1],
  // 150% from the enemy, 170% with Sigrid's
  [1, 1.7 / 1.5],
])(
  'raises only her direct hits in Aerial Patrol Spear (Stunned: %i)',
  (stunned, direct) => {
    const ratio = gain(stunned)
    for (const hit of [
      'BasicAttackFrostTippedSpear_0',
      'BasicAttackConvergingSpear3rdStage_0',
      'EXSpecialAttackScatteredJade_0',
      'ChainAttackEncroachingIce_0',
      'UltimateFrozenHeavens_0',
      'standardDmgInst',
    ])
      expect(ratio(key, hit), hit).toBeCloseTo(direct, 8)
    for (const [member, hit] of [
      [key, 'anomalyDmgInst'],
      [key, 'disorderDmgInst_ice'],
      [key, 'vortexDmgInst_ice'],
      // The Vortex of Sigrid's Freeze, as the Wind teammate lists it
      ['Roxy', 'vortexDmgInst_ice'],
      ['Roxy', 'standardDmgInst'],
      ['Roxy', 'anomalyDmgInst'],
    ] as const)
      expect(ratio(member, hit), `${member} ${hit}`).toBeCloseTo(1, 8)
  }
)
