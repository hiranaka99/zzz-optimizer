import type { formulas } from '../testFormulas'
import { ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'Norma' as const
type FormulaName = keyof (typeof formulas)[typeof key] & string

/** Norma with her initial CRIT Rate set to `crit_`, plus any extra entries */
function norma(
  crit_: number,
  member: Omit<SquadMember, 'key'> = {}
): SquadMember {
  const base = squad([{ key, core: member.core }]).initial(key, 'crit_')
  return {
    ...member,
    key,
    stats: [ownBuff.initial.crit_.add(crit_ - base), ...(member.stats ?? [])],
  }
}

/** In-combat CRIT DMG gained over initial CRIT DMG */
function critDmgBonus(member: SquadMember) {
  const s = squad([member])
  return s.final(key, 'crit_dmg_') - s.initial(key, 'crit_dmg_')
}

// 3.4 char_Norma_gen.json:188–240 (Core Passive text by Core level) and
// stats/Data/Characters/Norma.json:242–258 (coreParams, from HakushinData
// c89ce79 character/1571.json).
describe('Norma — Core Passive: Precise Guidance', () => {
  describe('CRIT DMG from initial CRIT Rate', () => {
    // Core F: +1.7% CRIT DMG per 1% initial CRIT Rate over 50%, up to +85%
    // (char_Norma_gen.json:234, Norma.json:243–246), e.g. 20 × 1.7% = 34%.
    it.each([
      [0.3, 0],
      [0.5, 0],
      [0.7, 0.34],
      [0.82, 0.544],
      [1, 0.85],
      [1.2, 0.85],
    ])('at Core F, initial CRIT Rate %f gives +%f CRIT DMG', (crit_, bonus) => {
      expect(critDmgBonus(norma(crit_))).toBeCloseTo(bonus)
    })

    // Spec #248: caps by Core level, from no Core Skill up to Core F
    // (Norma.json:246).
    it.each(Array.from([0.43, 0.5, 0.57, 0.64, 0.71, 0.78, 0.85].entries()))(
      'caps the bonus at Core level %i to +%f',
      (core, cap) => {
        expect(critDmgBonus(norma(1.2, { core }))).toBeCloseTo(cap)
        expect(critDmgBonus(norma(0.5, { core }))).toBeCloseTo(0)
      }
    )

    it('ignores in-combat CRIT Rate', () => {
      const plain = norma(0.6)
      const buffed = norma(0.6, { stats: [ownBuff.combat.crit_.add(0.3)] })
      expect(squad([buffed]).final(key, 'crit_')).toBeCloseTo(
        squad([plain]).final(key, 'crit_') + 0.3
      )
      // 10 steps over 50% × 1.7% at Core F (Norma.json:245)
      expect(critDmgBonus(buffed)).toBeCloseTo(0.17)
      expect(critDmgBonus(plain)).toBeCloseTo(0.17)
    })
  })

  describe('Daze from initial CRIT Rate', () => {
    const daze = (crit_: number, hit: string) =>
      squad([norma(crit_)]).formula(key, `${hit}:dazeBuildup` as FormulaName)

    it.each([
      'EXSpecialAttackEnNahBarrage_0',
      'EXSpecialAttackExplosiveExperiment_0',
      'SpecialAttackThermalShutdown_0',
      'SpecialAttackTargetPractice_0',
      'UltimateDoctrineOfSuperiorFirepower_0',
    ] as const)('raises Daze of %s, capped at +40% at Core F', (hit) => {
      // Core F: +0.8% Daze per 1% over 50%, up to +40% (char_Norma_gen.json:235,
      // Norma.json:247–250): 20 × 0.8% = 16%.
      expect(daze(0.7, hit) / daze(0.5, hit)).toBeCloseTo(1.16)
      expect(daze(1, hit) / daze(0.5, hit)).toBeCloseTo(1.4)
      expect(daze(1.2, hit) / daze(0.5, hit)).toBeCloseTo(1.4)
    })

    it.each([
      'BasicAttackEngineeringInsurance_0',
      'DashAttackDeadlineRush_0',
      'DodgeCounterComplianceTesting_0',
      'ChainAttackImpactDrill_0',
      'QuickAssistRoaringBackup_0',
      'AssistFollowUpTechnologicalSuppression_0',
    ] as const)('leaves Daze of %s unchanged', (hit) => {
      expect(daze(1.2, hit)).toBeCloseTo(daze(0.5, hit))
    })
  })

  // 1.25 ATK per Sheer Force, up to 1,200 ATK (char_Norma_gen.json:236,
  // Norma.json:251–253).
  describe('ATK from Sheer Force', () => {
    const atk = (sheerForce?: number) =>
      squad([
        {
          key,
          stats:
            sheerForce === undefined
              ? []
              : [ownBuff.combat.sheerForce.add(sheerForce)],
        },
      ]).final(key, 'atk')

    it('leaves ATK unchanged without Sheer Force', () => {
      const s = squad([{ key }])
      expect(s.final(key, 'sheerForce')).toBeCloseTo(0)
      expect(s.final(key, 'atk')).toBeCloseTo(s.initial(key, 'atk'))
    })

    it.each([
      [100, 125],
      [500, 625],
      [960, 1200],
      [2000, 1200],
    ])('with %i Sheer Force adds %i ATK', (sheerForce, bonus) => {
      expect(atk(sheerForce)).toBeCloseTo(atk() + bonus)
    })
  })
})
