import { describe, expect, it } from 'vitest'
import { type SquadMember, squad } from './testSquad'

const key = 'Billy'

const exSpecial = 'EXSpecialAttackClearanceTime_0:standardDmg'
const otherHits = [
  'BasicAttackFullFirepower_0:standardDmg', // Standing Fire
  'BasicAttackFullFirepower_1:standardDmg', // Standing Bullet
  'BasicAttackFullFirepower_2:standardDmg', // Crouching Fire
  'BasicAttackFullFirepower_3:standardDmg', // Crouching Bullet
  'BasicAttackFullFirepower_4:standardDmg', // Rolling Shot
  'BasicAttackFullFirepower_5:standardDmg', // Finishing Shot
  'DashAttackStarlightSanction_0:standardDmg',
  'DashAttackStarlightSanction_1:standardDmg',
  'DodgeCounterFairFight_0:standardDmg',
  'SpecialAttackStandStill_0:standardDmg',
  'SpecialAttackStandStill_1:standardDmg',
  'SpecialAttackStandStill_2:standardDmg',
  'ChainAttackStarlightMirage_0:standardDmg',
  'UltimateStarlightShineBright_0:standardDmg',
  'QuickAssistPowerOfTeamwork_0:standardDmg',
  'AssistFollowUpFatalShot_0:standardDmg',
] as const
const hits = [...otherHits, exSpecial] as const

describe('Billy — Core Passive in Crouching Shot', () => {
  // 25% at Core 0, 37.5% at Core 3 and 50% at Core 6:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1081.json#L1440
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1081.json#L1482
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1081.json#L1524
  it.each([
    [0, 0.25],
    [3, 0.375],
    [6, 0.5],
  ])('at Core %i, adds %f DMG Bonus to every attack', (core, bonus) => {
    const billy = (crouchingShot: number) =>
      squad([{ key, core, conds: { crouchingShot } }])
    const off = billy(0)
    const on = billy(1)
    expect(off.final(key, 'common_dmg_')).toBe(0)
    expect(on.final(key, 'common_dmg_')).toBeCloseTo(bonus, 8)
    for (const hit of hits) {
      expect(off.formula(key, hit), hit).toBeGreaterThan(0)
      expect(on.formula(key, hit) / off.formula(key, hit), hit).toBeCloseTo(
        1 + bonus,
        6
      )
    }
  })

  it('leaves his squad alone', () => {
    const anby = (crouchingShot: number) =>
      squad([{ key, conds: { crouchingShot } }, { key: 'Anby' }]).final(
        'Anby',
        'common_dmg_'
      )
    expect(anby(1)).toBe(anby(0))
  })
})

describe('Billy — Mindscape 4 proximity', () => {
  const damage = (mindscape: number, m4_proximity: number) => {
    const member: SquadMember = { key, mindscape, conds: { m4_proximity } }
    const [avg, crit, nonCrit] = (['avg', 'crit', 'nonCrit'] as const).map(
      (mode) => squad([member], [], mode)
    )
    return {
      avg: (hit: (typeof hits)[number]) => avg.formula(key, hit),
      critRate: (hit: (typeof hits)[number]) =>
        (avg.formula(key, hit) - nonCrit.formula(key, hit)) /
        (crit.formula(key, hit) - nonCrit.formula(key, hit)),
    }
  }

  // Up to 32%, in four equal steps at 20, 15, 10 and 5: see `sheets/Billy.ts`
  it.each([
    [0, 0],
    [1, 0.08],
    [2, 0.16],
    [3, 0.24],
    [4, 0.32],
  ])('at tier %i, adds %f CRIT Rate to the EX Special only', (tier, bonus) => {
    const far = damage(4, 0)
    const near = damage(4, tier)
    expect(near.critRate(exSpecial) - far.critRate(exSpecial)).toBeCloseTo(
      bonus,
      6
    )
    for (const hit of otherHits)
      expect(near.avg(hit), hit).toBeCloseTo(far.avg(hit), 6)
    // Nothing below M4
    expect(damage(3, tier).avg(exSpecial)).toBeCloseTo(
      damage(3, 0).avg(exSpecial),
      6
    )
  })
})
