import type { DamageType } from '../util'
import { ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Hugo'

const withDmgBonus = (type: DamageType) =>
  squad([{ key, stats: ownBuff.combat.dmg_.addWithDmgType(type, 0.5) }])

// Skill text: "The shot is considered a Basic Attack, with its DMG treated as
// Basic Attack DMG." The opening slash keeps the skill's own damage type.
// HakushinData c89ce79, character/1291.json:779 and 1349.
describe.each([
  ['DodgeCounterPhantasmSlash', 'dodgeCounter'],
  ['QuickAssistElegy', 'quickAssist'],
] as const)('%s', (ability, type) => {
  const slash = `${ability}_0:standardDmg` as const
  const shots = [
    `${ability}_1:standardDmg`,
    `${ability}_2:standardDmg`,
  ] as const
  const base = squad([{ key }])

  it('scales only the held shots with Basic Attack DMG', () => {
    const basic = withDmgBonus('basic')
    expect(basic.formula(key, slash)).toBeCloseTo(base.formula(key, slash))
    for (const shot of shots) {
      expect(base.formula(key, shot), shot).toBeGreaterThan(0)
      expect(basic.formula(key, shot), shot).toBeCloseTo(
        base.formula(key, shot) * 1.5
      )
    }
  })

  it(`scales only the slash with ${type} DMG`, () => {
    const own = withDmgBonus(type)
    expect(base.formula(key, slash)).toBeGreaterThan(0)
    expect(own.formula(key, slash)).toBeCloseTo(base.formula(key, slash) * 1.5)
    for (const shot of shots)
      expect(own.formula(key, shot), shot).toBeCloseTo(base.formula(key, shot))
  })
})

// Daze at level 1, its growth per level, and Anomaly Buildup:
// HakushinData c89ce79, character/1291.json:841 and 1363.
it.each([
  ['DodgeCounterPhantasmSlash_1', 'dodge', 1.247, 0.057, 113.33 / 95],
  ['DodgeCounterPhantasmSlash_2', 'dodge', 1.632, 0.075, 148.3 / 95],
  ['QuickAssistElegy_1', 'assist', 0.624, 0.029, 56.66 / 47.5],
  ['QuickAssistElegy_2', 'assist', 0.816, 0.038, 74.15 / 47.5],
] as const)(
  'keeps the Daze and Anomaly Buildup of %s on its own skill',
  (hit, skill, daze, growth, buildupPerSlash) => {
    const at = (
      skills: Partial<Record<'basic' | 'dodge' | 'assist', number>>
    ) => squad([{ key, skills: { basic: 1, dodge: 1, assist: 1, ...skills } }])
    const lv1 = at({})
    const slash =
      skill === 'dodge' ? 'DodgeCounterPhantasmSlash_0' : 'QuickAssistElegy_0'
    const dazeLv1 = lv1.formula(key, `${hit}:dazeBuildup`)
    expect(at({ [skill]: 11 }).formula(key, `${hit}:dazeBuildup`)).toBeCloseTo(
      dazeLv1 * ((daze + 10 * growth) / daze)
    )
    expect(at({ basic: 11 }).formula(key, `${hit}:dazeBuildup`)).toEqual(
      dazeLv1
    )
    expect(lv1.formula(key, `${hit}:anomBuildup`)).toBeCloseTo(
      lv1.formula(key, `${slash}:anomBuildup`) * buildupPerSlash
    )
  }
)

// The game groups the "1st, 2nd, and 3rd hit" under element 200, like Hugo's
// Physical Dash Attack; his Ice skills have 202 (HakushinData c89ce79,
// character/1291.json:1694-1735).
it('deals Physical DMG with the 3rd Basic Attack hit', () => {
  const hit = 'BasicAttackDarkAbyssQuartet_2:standardDmg'
  const withAttributeBonus = (attribute: 'physical' | 'ice') =>
    squad([{ key, stats: [ownBuff.combat.dmg_[attribute].add(0.5)] }])
  const dmg = squad([{ key }]).formula(key, hit)
  expect(dmg).toBeGreaterThan(0)
  expect(withAttributeBonus('physical').formula(key, hit)).toBeCloseTo(
    dmg * 1.5
  )
  expect(withAttributeBonus('ice').formula(key, hit)).toBeCloseTo(dmg)
})
