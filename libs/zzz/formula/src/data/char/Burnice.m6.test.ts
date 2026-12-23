import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { fireRes, resGain } from '../directIgnore/testIgnoreTable'
import { own, ownBuff } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { type SquadMember, squad } from './testSquad'

const key = 'Burnice'
const specialAfterburn = 'm6_additional_afterburn_dmg'
const extraBurn = 'm6_burn_dmg'
const doubleShot = 'EXSpecialAttackIntenseHeatStirringMethodDoubleShot_0'

const burnice = (
  build: Omit<SquadMember, 'key'> = {},
  mates: SquadMember[] = []
) => squad([{ key, mindscape: 6, ...build }, ...mates], [], 'nonCrit')

describe('Burnice Mindscape 6 special Afterburn', () => {
  /** The Anomaly Proficiency bonus on Afterburn, 30% at 300 */
  const apBonus = (anomProf: number) => Math.min(anomProf / 1000, 0.3)

  // 60%, and Mindscape 1's 100%, which covers both Afterburns:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/BurniceAbility/Burnice_Talent_01.json#L59-L73
  it('deals 160% of her ATK', () => {
    const { formula, final } = burnice()
    // The reference hit uses 150% ATK with the same enemy factors
    expect(
      formula(key, specialAfterburn) / formula(key, 'standardDmgInst')
    ).toBeCloseTo((1.6 / 1.5) * (1 + apBonus(final(key, 'anomProf'))))
  })

  // Set from 100, since her own 120 would reach the cap before 200 more
  it.each([
    [200, 0.2],
    [400, 0.2],
  ])(
    'gains 1%% DMG per 10 Anomaly Proficiency, up to 30%%: %i more than 100',
    (added, gained) => {
      const own = burnice().final(key, 'anomProf')
      const withAp = (anomProf: number) => {
        const result = burnice({
          stats: [ownBuff.combat.anomProf.add(anomProf - own)],
        })
        expect(result.final(key, 'anomProf')).toBeCloseTo(anomProf)
        return result
      }
      const base = withAp(100)
      const buffed = withAp(100 + added)
      for (const hit of [specialAfterburn, 'core_afterburn_dmg'])
        expect(
          buffed.formula(key, hit) / base.formula(key, hit),
          hit
        ).toBeCloseTo((1.1 + gained) / 1.1)
    }
  )

  it('is locked below Mindscape 6', () => {
    expect(burnice({ mindscape: 5 }).formula(key, specialAfterburn)).toBe(0)
  })
})

// "trigger an additional instance of Burn DMG equal to 1,800% of the original
// DMG", HakushinData c89ce79, character/1171.json:1895
describe('Burnice Mindscape 6 extra Burn', () => {
  const listed = ({ calc }: ReturnType<typeof squad>, owner: CharacterKey) =>
    calc
      .withTag({ src: owner, dst: owner })
      .listFormulas(own.listing.formulas)
      .filter(({ tag }) => tag.name === extraBurn)

  it('is a hit of its own at 1,800% of her Burn, which stays at 100%', () => {
    const { calc } = burnice()
    const burn = listedTargetValue(calc, key, 'anomalyDmgInst')
    expect(burn).toBeCloseTo(
      listedTargetValue(burnice({ mindscape: 5 }).calc, key, 'anomalyDmgInst')
    )
    expect(listedTargetValue(calc, key, extraBurn) / burn).toBeCloseTo(18)
  })

  it('is listed as Fire Anomaly DMG for Burnice alone', () => {
    const result = burnice({}, [{ key: 'Soldier11' }])
    expect(
      listed(result, key).map(({ tag }) => [tag.attribute, tag.damageType1])
    ).toEqual([['fire', 'anomaly']])
    expect(listed(result, 'Soldier11')).toEqual([])
  })

  it.each([0, 5])(
    'is unlisted and 0 at Mindscape %i, even with flat DMG',
    (mindscape) => {
      const locked = burnice({
        mindscape,
        stats: [ownBuff.combat.anom_flat_dmg.add(1000)],
      })
      expect(listed(locked, key)).toEqual([])
      expect(locked.formula(key, extraBurn)).toBe(0)
    }
  )
})

// The enemy's Burn handler doesn't check who dealt the Burn. The one for direct
// hits lists only Burnice's:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/BurniceAbility/Burnice_Talent_04.json#L112-L152
describe('Burnice Mindscape 6 Fire RES ignore', () => {
  const pair = (exSpecial_active: number, mindscape = 6) =>
    burnice({ mindscape, conds: { exSpecial_active } }, [{ key: 'Soldier11' }])
  const gain = (mindscape?: number) => {
    const on = pair(1, mindscape)
    const off = pair(0, mindscape)
    return (member: typeof key | 'Soldier11', hit: string) =>
      on.formula(member, hit as never) / off.formula(member, hit as never)
  }

  it('covers every squad member’s Burn while Double Shot is active', () => {
    const ratio = gain()
    for (const member of [key, 'Soldier11'] as const) {
      expect(ratio(member, 'anomalyDmgInst'), member).toBeCloseTo(
        resGain(0.25, fireRes)
      )
      expect(ratio(member, 'disorderDmgInst_fire'), member).toBeCloseTo(1)
    }
    expect(ratio(key, extraBurn)).toBeCloseTo(resGain(0.25, fireRes))
  })

  it('covers only Burnice’s Double Shot and special Afterburn among direct hits', () => {
    const ratio = gain()
    for (const hit of [`${doubleShot}:standardDmg`, specialAfterburn])
      expect(ratio(key, hit), hit).toBeCloseTo(resGain(0.25, fireRes))
    for (const hit of ['standardDmgInst', 'core_afterburn_dmg'])
      expect(ratio(key, hit), hit).toBeCloseTo(1)
    const [on, off] = [1, 0].map((active) => {
      const view = pair(active).calc.withTag({
        src: 'Soldier11',
        dst: 'Soldier11',
      })
      return Object.fromEntries(
        view
          .listFormulas(own.listing.formulas)
          .filter(({ tag }) => tag.q === 'standardDmg')
          .map((hit) => [hit.tag.name, view.compute(hit).val])
      )
    })
    expect(Object.keys(on).length).toBeGreaterThan(5)
    expect(on).toEqual(off)
  })

  it('needs Mindscape 6', () => {
    for (const member of [key, 'Soldier11'] as const)
      expect(gain(5)(member, 'anomalyDmgInst'), member).toBeCloseTo(1)
  })
})
