import { formulas } from '../testFormulas'
import { enemy, ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Harumasa'

/** Harumasa with 10% combat ATK% of his own */
const harumasa = (potential: number, focus: number) =>
  squad(
    [
      {
        key,
        potential,
        mindscape: 6,
        conds: { focus },
        stats: [ownBuff.combat.atk_.add(0.1)],
      },
    ],
    [enemy.common.res_.electric.add(0.2)]
  )

const damageNames = (
  Object.keys(formulas[key]) as (keyof (typeof formulas)[typeof key])[]
).filter((name) => /Dmg$/.test(formulas[key][name].tag.q!))
/** The game tags these hits `FinishingSlash` */
const finishingSlash = [
  'DashAttackHitenNoTsuruSlash_0:standardDmg',
  'DashAttackHitenNoTsuruSlash_1:standardDmg',
  'DashAttackHitenNoTsuruSlash_2:standardDmg',
  'ChasingThunder_0:standardDmg',
]

// ZZZ 3.4, "Potential Awakening: Focus" (HakushinData c89ce79,
// character/1201.json:2119-2160). One 12s modifier holds both bonuses, and EX
// Special Attack, Chain Attack or Ultimate starts it:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Harumasa_Upgrade_02.json#L40-L95
describe('Harumasa Potential Awakening: Focus', () => {
  // Combat log B of #78 adds the 12% to other combat ATK%
  it.each([
    { potential: 0, atk_: 0 },
    { potential: 1, atk_: 0 },
    { potential: 2, atk_: 0.04 },
    { potential: 6, atk_: 0.12 },
  ])(
    'adds $atk_ to combat ATK% at Potential Lv. $potential',
    ({ potential, atk_ }) => {
      const [off, on] = [harumasa(potential, 0), harumasa(potential, 1)]
      const initial = on.initial(key, 'atk')
      expect(off.final(key, 'atk') / initial).toBeCloseTo(1.1)
      expect(on.final(key, 'atk') / initial).toBeCloseTo(1.1 + atk_)
    }
  )

  // The three Slash hits and Chasing Thunder are the ones tagged
  // `FinishingSlash` in combat log B of #78, which shows the RES ignore on them
  // and on no other Electric hit
  it.each([
    { potential: 0, atk_: 0, resIgn_: 0 },
    { potential: 1, atk_: 0, resIgn_: 0 },
    { potential: 2, atk_: 0.04, resIgn_: 0.05 },
    { potential: 6, atk_: 0.12, resIgn_: 0.15 },
  ])(
    'raises all damage by its ATK, and only Slash and Chasing Thunder by $resIgn_ RES ignore, at Potential Lv. $potential',
    ({ potential, atk_, resIgn_ }) => {
      const [off, on] = [harumasa(potential, 0), harumasa(potential, 1)]
      const atkGain = (1.1 + atk_) / 1.1
      const resGain = (1 - 0.2 + resIgn_) / (1 - 0.2)
      const raised = damageNames.filter((name) => {
        const before = off.formula(key, name)
        // Enhanced-only hits are 0 at Potential Lv. 0
        if (!before) return false
        const covered = finishingSlash.includes(name)
        const gain = on.formula(key, name) / before
        expect
          .soft(gain, name)
          .toBeCloseTo(atkGain * (covered ? resGain : 1), 8)
        return true
      })
      expect(raised).toEqual(
        expect.arrayContaining([
          ...finishingSlash.slice(0, potential ? 4 : 3),
          'BasicAttackCloudPiercer_0:standardDmg', // Physical
          'BasicAttackFallingFeather_0:standardDmg',
          'ChainAttackKaiHanare_0:standardDmg',
          'UltimateZanshin_0:standardDmg',
          'm6_dmg',
          'anomalyDmgInst',
          ...(potential
            ? ['EXSpecialAttackNowhereToRunPatrol_0:standardDmg']
            : []),
        ])
      )
    }
  )
})
