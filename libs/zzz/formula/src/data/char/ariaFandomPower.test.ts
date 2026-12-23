import { enemy, ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Aria'
const teammateHit = 'EXSpecialAttackStuffedSugarcoatedBullet_0:anomBuildup'

function attacks(mindscape: number, fandomPower: number) {
  return squad(
    [
      {
        key,
        core: 0,
        mindscape,
        conds: { fandomPower },
        stats: [ownBuff.combat.anomBuildup_.ether.add(0.25)],
      },
      { key: 'Nicole' },
    ],
    [enemy.common.anomBuildupRes_.ether.add(0.3)]
  ).formula
}

// ZZZ 3.4, HakushinData c89ce79 character/1501.json (115 AM, Perfect
// Pitch hit tables and description at line 278). +25% and 30% RES are
// fixture inputs. Each stack adds ten points to the buildup bonus.
it('adds Fandom Power only to the next Perfect Pitch, including enhanced hits', () => {
  const off = attacks(0, 0)
  for (const [count, bonus] of [
    [0, 1.25],
    [1, 1.35],
    [2, 1.45],
  ]) {
    const hit = attacks(0, count)
    expect(hit('Nicole', teammateHit)).toBe(off('Nicole', teammateHit))
    // Coordinated rows add skill 1501022 to the main hit (1501.json:599–618,670–689).
    const bases = [1.32, 1.5066, 1.3, 1.3 + 0.195, 1.7166, 1.7166 + 0.195]
    for (const [index, base] of bases.entries()) {
      const pitch = `BasicAttackPerfectPitch_${index}`
      expect(hit(key, `${pitch}:anomBuildup`)).toBeCloseTo(
        base * 1.15 * bonus * 0.7,
        6
      )
      for (const dimension of ['standardDmg', 'dazeBuildup']) {
        const name = `${pitch}:${dimension}`
        expect(hit(key, name)).toBe(off(key, name))
      }
    }
    for (const name of [
      'BasicAttackSweetMelody_0',
      'EXSpecialAttackFallIntoDelusion_0',
      'ChainAttackDreamCollab_0',
    ]) {
      expect(hit(key, `${name}:anomBuildup`)).toBe(
        off(key, `${name}:anomBuildup`)
      )
    }
  }
})

// ZenlessData e394577 Data/_unsorted/Aria_Talent_01.json:65-111
// applies a hit-local RES delta. FileCfg/AbilityConfigTemplateTb.json
// overrides it to -0.10, so 30% RES becomes 20% for eligible hits only.
it('applies M1 Ether buildup RES ignore only to Aria’s Basic, Special and EX Special hits', () => {
  for (const count of [0, 1, 2]) {
    const m0 = attacks(0, count)
    const m1 = attacks(1, count)
    for (const name of [
      'BasicAttackSweetMelody_0',
      'BasicAttackPerfectPitch_2',
      'BasicAttackPerfectPitch_4',
      'BasicAttackPerfectPitch_5',
      'SpecialAttackFullSugarElectronica_0',
      'EXSpecialAttackFallIntoDelusion_0',
    ]) {
      const buildup = `${name}:anomBuildup`
      expect(m0(key, buildup)).toBeGreaterThan(0)
      expect(m1(key, buildup) / m0(key, buildup), name).toBeCloseTo(
        0.8 / 0.7,
        6
      )
      for (const dimension of ['standardDmg', 'dazeBuildup']) {
        const target = `${name}:${dimension}`
        expect(m1(key, target)).toBe(m0(key, target))
      }
    }
    for (const [member, target] of [
      [key, 'ChainAttackDreamCollab_0:anomBuildup'],
      [key, 'DashAttackSilkySmoothCombo_0:anomBuildup'],
      [key, 'anomalyBuildupInst'],
      ['Nicole', teammateHit],
    ] as const) {
      expect(m0(member, target)).toBeGreaterThan(0)
      expect(m1(member, target)).toBe(m0(member, target))
    }
  }
})
