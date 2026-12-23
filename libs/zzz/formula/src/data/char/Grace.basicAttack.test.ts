import { expect, it } from 'vitest'
import { ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Grace'

// ZZZ 3.4 char_Grace_gen.json, BasicAttackHighPressureSpike: "launching Basic
// Attacks [...] allows Grace to reposition herself and deal Physical DMG".
// Combat logs in #481 show Moving Shot (1181015) as Physical.
it.each([
  ['1st-Hit', 'physical', 0],
  ['2nd-Hit', 'physical', 1],
  ['3rd-Hit', 'electric', 2],
  ['4th-Hit', 'physical', 3],
  ['Moving Shot', 'physical', 4],
] as const)('%s of High-Pressure Spike deals %s DMG', (_, attribute, index) => {
  const dmg = (bonus?: 'physical' | 'electric') =>
    squad([
      {
        key,
        stats: bonus ? [ownBuff.combat.dmg_[bonus].add(0.5)] : [],
      },
    ]).formula(key, `BasicAttackHighPressureSpike_${index}:standardDmg`)
  for (const bonus of ['physical', 'electric'] as const)
    expect(dmg(bonus) / dmg(), bonus).toBeCloseTo(
      bonus === attribute ? 1.5 : 1,
      8
    )
})
