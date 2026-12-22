import type { formulas } from '../testFormulas'
import { conditionalEntries, ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'NangongYu' as const
type FormulaName = keyof (typeof formulas)[typeof key] & string

const impactHit = 'BasicAttackAdorableExplosiveImpact_0'
const teammateHit = 'BasicAttackThunderbolt_0'

/** Nangong Yu with initial Anomaly Mastery set to `anomMas`, plus any extra entries */
function nangongYu(
  anomMas: number,
  member: Omit<SquadMember, 'key'> = {}
): SquadMember {
  const base = squad([{ key, core: member.core }]).initial(key, 'anomMas')
  return {
    ...member,
    key,
    stats: [
      ownBuff.initial.anomMas.add(anomMas - base),
      ...(member.stats ?? []),
    ],
  }
}

// ZZZ 3.4 Core Passive: Prodigious Idol, HakushinData c89ce79,
// character/1511.json:1472. Expected values are the text's at each Core level.
describe('Nangong Yu — Core Passive: Prodigious Idol', () => {
  it('ignores the removed placeholder settings', () => {
    const savedBuild = (conds?: Record<string, number>) =>
      squad(
        [{ key, mindscape: 6, conds }, { key: 'Anby' }],
        [
          conditionalEntries('enemy', key, null)('isStunned', 1),
          conditionalEntries('enemy', 'Anby', null)('isStunned', 1),
        ]
      )
    const plain = savedBuild()
    const old = savedBuild({
      boolConditional: 1,
      listConditional: 1,
      numConditional: 2,
    })
    for (const member of [key, 'Anby'] as const) {
      expect(old.final(member, 'common_dmg_')).toBeCloseTo(0)
      expect(plain.formula(member, 'standardDmgInst')).toBeGreaterThan(0)
      expect(old.formula(member, 'standardDmgInst')).toBeCloseTo(
        plain.formula(member, 'standardDmgInst')
      )
    }
  })

  it.each([
    [0, 60],
    [1, 70],
    [6, 120],
  ])('at Core level %i adds %i Anomaly Proficiency', (core, bonus) => {
    const s = squad([{ key, core }])
    // Base Anomaly Proficiency (character/1511.json Stats.ElementMystery)
    expect(s.initial(key, 'anomProf')).toBeCloseTo(93)
    expect(s.final(key, 'anomProf')).toBeCloseTo(93 + bonus)
  })

  describe('Impact from initial Anomaly Mastery', () => {
    // Base Impact is 120 (character/1511.json Stats.BreakStun).
    it.each([
      [90, 120],
      [110, 120],
      [110.5, 120.5],
      [126, 136],
      [200, 210],
      [500, 510],
    ])('%f initial Anomaly Mastery gives %f Impact', (anomMas, impact) => {
      const s = squad([nangongYu(anomMas)])
      expect(s.initial(key, 'anomMas')).toBeCloseTo(anomMas)
      expect(s.final(key, 'impact')).toBeCloseTo(impact)
    })

    it('raises Daze with it', () => {
      const daze = (anomMas: number) =>
        squad([nangongYu(anomMas)]).formula(
          key,
          `${impactHit}:dazeBuildup` as FormulaName
        )
      expect(daze(110)).toBeGreaterThan(0)
      expect(daze(90)).toBeCloseTo(daze(110))
      expect(daze(170) / daze(110)).toBeCloseTo(180 / 120)
    })

    it('ignores Anomaly Mastery gained in combat', () => {
      const plain = squad([nangongYu(126)])
      const buffed = squad([
        nangongYu(126, { stats: [ownBuff.combat.anomMas.add(50)] }),
      ])
      expect(buffed.final(key, 'anomMas')).toBeCloseTo(
        plain.final(key, 'anomMas') + 50
      )
      expect(buffed.final(key, 'impact')).toBeCloseTo(136)
      expect(plain.final(key, 'impact')).toBeCloseTo(136)
    })
  })

  describe('30s buff from Adorable Explosive Impact or the EX Special Attack', () => {
    /** Each member's listed values with the buff on, over the values with it off */
    const gains = (core: number) => {
      const build = (coreBuff: number) =>
        squad([{ key, core, conds: { coreBuff } }, { key: 'Anby' }])
      const on = build(1)
      const off = build(0)
      const ratios = <K extends typeof key | 'Anby'>(
        member: K,
        ...names: (keyof (typeof formulas)[K] & string)[]
      ) =>
        names.map((name) => {
          expect(off.formula(member, name)).toBeGreaterThan(0)
          return on.formula(member, name) / off.formula(member, name)
        })
      return {
        nangongYu: ratios(
          key,
          `${impactHit}:standardDmg` as FormulaName,
          `${impactHit}:anomBuildup` as FormulaName,
          `${impactHit}:dazeBuildup` as FormulaName
        ),
        anby: ratios(
          'Anby',
          `${teammateHit}:standardDmg` as never,
          `${teammateHit}:anomBuildup` as never,
          `${teammateHit}:dazeBuildup` as never
        ),
      }
    }

    // DMG, Anomaly Buildup Rate and Daze by Core level
    it.each([
      [0, 1.13, 1.17, 1.11],
      [1, 1.15, 1.2, 1.125],
      [2, 1.17, 1.23, 1.14],
      [3, 1.19, 1.26, 1.155],
      [4, 1.21, 1.29, 1.17],
      [5, 1.23, 1.32, 1.185],
      [6, 1.25, 1.35, 1.2],
    ])(
      "at Core level %i multiplies squad DMG by %f, and only Nangong Yu's buildup by %f and Daze by %f",
      (core, dmg, buildup, daze) => {
        const { nangongYu, anby } = gains(core)
        for (const [index, ratio] of [dmg, buildup, daze].entries())
          expect(nangongYu[index]).toBeCloseTo(ratio)
        for (const [index, ratio] of [dmg, 1, 1].entries())
          expect(anby[index]).toBeCloseTo(ratio)
      }
    )

    it('gives nobody anything while off', () => {
      const s = squad([{ key }, { key: 'Anby' }])
      for (const member of [key, 'Anby'] as const)
        for (const stat of ['common_dmg_', 'anomBuildup_', 'dazeInc_'] as const)
          expect(s.final(member, stat)).toBeCloseTo(0)
    })
  })
})
