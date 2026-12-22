import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Dialyn'

/** Dialyn's in-combat Impact, with her initial CRIT Rate set to `crit_` */
function impact(crit_: number, { core = 6, combatCrit_ = 0 } = {}) {
  const base = squad([{ key, core }]).initial(key, 'crit_')
  const stats = [
    ownBuff.initial.crit_.add(crit_ - base),
    ownBuff.combat.crit_.add(combatCrit_),
  ]
  const dialyn = squad([{ key, core, stats }])
  expect(dialyn.final(key, 'crit_')).toBeCloseTo(crit_ + combatCrit_)
  return dialyn.final(key, 'impact')
}

// "If her initial CRIT Rate surpasses 50%, her Impact increases by 2 for each
// additional 1%, up to a maximum increase of 100" at Core F, 1.4 without Core
// Skills (HakushinData c89ce79, character/1481.json, in
// stats/Data/Characters/Dialyn.json:230-235). The game reads `property(Crit)`,
// not `Crit_Battle`, and doesn't round to whole percents:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Azural_UniqueSkill.json#L247
// Dialyn's own Impact is 110 (stats/Data/Characters/Dialyn.json:16).
describe('Dialyn — Core Passive Impact', () => {
  it.each([0, 0.2])(
    'is 148.8 at 69.4% initial CRIT Rate, with +%f in combat',
    (combatCrit_) => {
      expect(impact(0.694, { combatCrit_ })).toBeCloseTo(148.8)
    }
  )

  it.each([
    { core: 6, crit_: 0.4, bonus: 0 },
    { core: 6, crit_: 0.5, bonus: 0 },
    { core: 6, crit_: 0.755, bonus: 51 },
    { core: 6, crit_: 1, bonus: 100 },
    { core: 6, crit_: 1.2, bonus: 100 },
    { core: 0, crit_: 0.5, bonus: 0 },
    { core: 0, crit_: 0.7, bonus: 28 },
    { core: 0, crit_: 1, bonus: 70 },
  ])(
    'gains $bonus at $crit_ initial CRIT Rate and Core level $core',
    ({ core, crit_, bonus }) => {
      expect(impact(crit_, { core })).toBeCloseTo(110 + bonus)
      expect(impact(crit_, { core, combatCrit_: 0.2 })).toBeCloseTo(110 + bonus)
    }
  )
})

/** The CRIT DMG of one of Dialyn's hits, next to `teammate` */
function critDmg(hit: string, teammate: CharacterKey) {
  const [crit, nonCrit] = (['crit', 'nonCrit'] as const).map((mode) =>
    squad([{ key, mindscape: 6 }, { key: teammate }], [], mode).formula(
      key,
      hit as never
    )
  )
  expect(nonCrit, hit).toBeGreaterThan(0)
  return crit / nonCrit - 1
}

// "When another character in your squad is an Attack or Rupture character:
// Dialyn's EX Special Attack CRIT DMG is increased by 50%" (HakushinData
// c89ce79, character/1481.json, in char_Dialyn_gen.json:264-269). The game adds
// it on hits tagged `AttackSpecial` + `ExSp`:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Azural_MathSkill.json#L52-L69
// Mindscape 6's hit "is treated as EX Special Attack DMG". Dialyn's own CRIT DMG
// is 50%.
describe('Dialyn — Additional Ability CRIT DMG', () => {
  const exSpecial = [
    'EXSpecialAttackRock_0:standardDmg',
    'EXSpecialAttackScissors_0:standardDmg',
    'EXSpecialAttackPaper_0:standardDmg',
    'EXSpecialAttackGetLost_0:standardDmg',
    'm6_dmg',
  ]
  const others = [
    'BasicAttackHappyToBeOfService_0:standardDmg',
    'DashAttackSuddenCall_0:standardDmg',
    'DodgeCounterNumberUnavailable_0:standardDmg',
    'SpecialAttackWelcomeGesture_0:standardDmg',
    'QuickAssistForwardCall_0:standardDmg',
    'AssistFollowUpBacktoBackCalls_0:standardDmg',
    'ChainAttackWelcomeMat_0:standardDmg',
    'UltimateServiceStoppedForNumberDialed_0:standardDmg',
  ]

  it.each([
    { specialty: 'Attack', teammate: 'Soldier11', exSpecialCritDmg: 1 },
    { specialty: 'Rupture', teammate: 'Yixuan', exSpecialCritDmg: 1 },
    { specialty: 'Support', teammate: 'Nicole', exSpecialCritDmg: 0.5 },
  ] as const)(
    'is $exSpecialCritDmg on EX Special Attacks only, with $teammate ($specialty)',
    ({ teammate, exSpecialCritDmg }) => {
      for (const hit of exSpecial)
        expect(critDmg(hit, teammate), hit).toBeCloseTo(exSpecialCritDmg)
      for (const hit of others)
        expect(critDmg(hit, teammate), hit).toBeCloseTo(0.5)
    }
  )
})
