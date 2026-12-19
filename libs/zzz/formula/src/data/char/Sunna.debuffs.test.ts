import { conditionalEntries, enemy } from '../util'
import { squad } from './testSquad'

const key = 'Sunna'
const hit = 'BasicAttackMischiefMeteorHammer_0:standardDmg'

// ZZZ 3.4, HakushinData c89ce79 character/1491.json:1654.
// stats/Data/Characters/{Sunna,Anby,Ellen,Aria}.json:5–6.
it.each([
  { teammates: [], multiplier: 1.5 },
  { teammates: ['Anby'], multiplier: 1.5 },
  { teammates: ['Ellen'], multiplier: 1.8 },
  { teammates: ['Aria'], multiplier: 1.8 },
  { teammates: ['Ellen', 'Aria'], multiplier: 1.8 },
] as const)(
  'Daydreamer’s Counterpoint after the Veil ends with $teammates',
  ({ teammates, multiplier }) => {
    const build = (applied: boolean, stunned: number) =>
      squad(
        [
          { key, conds: applied ? { daydreamersCounterpoint: 1 } : {} },
          ...teammates.map((key) => ({ key })),
        ],
        [conditionalEntries('enemy', key, null)('isStunned', stunned)]
      )
    const off = build(false, 1)
    const on = build(true, 1)
    expect(off.calc.compute(enemy.common.stun_).val).toBeCloseTo(1.5)
    expect(on.calc.compute(enemy.common.stun_).val).toBeCloseTo(multiplier)
    expect(on.formula(key, hit) / off.formula(key, hit)).toBeCloseTo(
      multiplier / 1.5
    )
    expect(build(true, 0).formula(key, hit)).toBeCloseTo(
      build(false, 0).formula(key, hit)
    )
  }
)

// #331 requires no extra damage outside Stun, even when the hit reads
// the Stun DMG Multiplier through Veil Vulnerability.
it.each([
  [0, 1],
  [1, 1.8 / 1.5],
])(
  'Counterpoint on a Veil Vulnerability hit with Stunned set to %i',
  (stunned, ratio) => {
    const trigger = 'YeShunguang'
    const damage = (applied: number) =>
      squad(
        [
          { key: trigger },
          { key, conds: { daydreamersCounterpoint: applied } },
        ],
        [conditionalEntries('enemy', trigger, null)('isStunned', stunned)]
      ).formula(
        trigger,
        'BasicAttackEnlightenedMindSplittingCurrents_0:standardDmg'
      )
    expect(damage(1) / damage(0)).toBeCloseTo(ratio, 6)
  }
)

function withAnby(mindscape: number, conds?: Record<string, number>) {
  return squad([{ key, mindscape, conds }, { key: 'Anby' }])
}

// HakushinData c89ce79 character/1491.json:1673. At Lv60, 794 Level
// Factor against the fixture’s 953 DEF (common/dmg.ts and testSquad.ts).
it.each([
  [0, 3, 0],
  [1, -1, 0],
  [1, 0, 0],
  [1, 1, 0.07],
  [1, 2, 0.14],
  [1, 3, 0.21],
  [1, 4, 0.21],
])(
  'at M%i with %i Cat’s Gaze stacks, reduces DEF for the squad',
  (mindscape, stacks, reduction) => {
    const off = withAnby(mindscape)
    const on = withAnby(mindscape, { catsGazeStacks: stacks })
    expect(off.calc.compute(enemy.common.defRed_).val).toBe(0)
    expect(on.calc.compute(enemy.common.defRed_).val).toBeCloseTo(reduction)
    const ratio = (794 + 953) / (794 + 953 * (1 - reduction))
    for (const member of [key, 'Anby'] as const)
      expect(
        on.formula(member, 'standardDmgInst') /
          off.formula(member, 'standardDmgInst')
      ).toBeCloseTo(ratio, 6)
  }
)

// HakushinData c89ce79 character/1491.json:1691.
it.each([
  [3, 0],
  [4, 0.18],
])(
  'at M%i, grants the post-Ultimate DMG Bonus to Sunna and Anby',
  (mindscape, bonus) => {
    const off = withAnby(mindscape)
    const on = withAnby(mindscape, { afterUltimate: 1 })
    for (const member of [key, 'Anby'] as const) {
      expect(
        on.final(member, 'common_dmg_') - off.final(member, 'common_dmg_')
      ).toBeCloseTo(bonus)
      expect(
        on.formula(member, 'standardDmgInst') /
          off.formula(member, 'standardDmgInst')
      ).toBeCloseTo(1 + bonus, 6)
    }
  }
)
