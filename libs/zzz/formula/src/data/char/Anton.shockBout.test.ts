import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { describe, expect, it } from 'vitest'
import { own, ownBuff } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { type CritMode, type SquadMember, squad } from './testSquad'

const key = 'Anton'
const bout = 'ability_shock_dmg'
const shock = 'anomalyDmgInst'
const on = { burst_mode: 1 }
const id = (agent: CharacterKey) => Number(getCharacterMeta(agent).id)

/** Anton and his mates, with his settings */
const anton = (
  conds: Record<string, number>,
  mates: SquadMember[] = [{ key: 'Grace' }],
  critMode?: CritMode
) => {
  const { calc, formula } = squad([{ key, conds }, ...mates], [], critMode)
  const listed = (owner: CharacterKey) =>
    calc
      .withTag({ src: owner, dst: owner })
      .listFormulas(own.listing.formulas)
      .filter(({ tag }) => tag.name === bout)
  return {
    dmg: (owner: CharacterKey, name: string) =>
      listedTargetValue(calc, owner, name),
    formula,
    listed,
  }
}

// ZZZ 3.4, HakushinData c89ce79, character/1111.json:1727: in Burst Mode
// "triggers an additional bout of Shock DMG at 45% of the original DMG".
describe('Anton’s Burst Mode Shock bout', () => {
  it('leaves the squad’s other hits as they are', () => {
    const off = anton({})
    const burst = anton(on)
    // Pinned from before the bout, with Burst Mode off
    expect(burst.dmg(key, shock)).toBeCloseTo(809.55, 2)
    expect(burst.dmg('Grace', shock)).toBeCloseTo(1088.65, 2)
    for (const [owner, name] of [
      [key, shock],
      [key, 'disorderDmgInst_electric'],
      [key, 'standardDmgInst'],
      [key, 'BasicAttackEnthusiasticDrillsBurstMode_1'],
      ['Grace', shock],
      ['Grace', 'disorderDmgInst_electric'],
    ] as const)
      expect(burst.dmg(owner, name), `${owner} ${name}`).toBe(
        off.dmg(owner, name)
      )
  })

  it.each([
    ['his own Shock when unset', {}, key],
    ['his own Shock when chosen', { shockSource: id(key) }, key],
    ['Grace’s Shock', { shockSource: id('Grace') }, 'Grace'],
  ] as const)('deals 45%% of %s', (_, conds, source) => {
    // Different level, stats and modifiers, so that nothing of Anton's fits
    const mates: SquadMember[] = [
      {
        key: 'Grace',
        level: 50,
        stats: [
          ownBuff.combat.pen_.add(0.2),
          ownBuff.combat.buff_.add(0.3),
          ownBuff.combat.anom_crit_.add(0.5),
          ownBuff.combat.anom_crit_dmg_.add(1),
        ],
      },
    ]
    const { dmg, listed } = anton({ burst_mode: 1, ...conds }, mates)
    expect(dmg(key, bout) / dmg(source, shock)).toBeCloseTo(0.45, 8)
    expect(dmg(key, shock)).not.toBeCloseTo(dmg('Grace', shock), 0)
    expect(
      listed(key).map(({ tag }) => [tag.attribute, tag.damageType1])
    ).toEqual([['electric', 'anomaly']])
    expect(listed('Grace')).toEqual([])
  })

  // 18% per stack, up to 2 (HakushinData c89ce79, character/1181.json:1384). The
  // logs in #481 show 36% on Shock. That the bout gets it too is read from the
  // data, not measured: her debuff raises every Electric Anomaly hit on the
  // enemy, whoever deals it.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LisaAbility/Lisa_Elec_MathSkill.json#L186-L214
  it.each([key, 'Grace'] as const)(
    'gains Grace’s Shock multiplier from %s’s Shock',
    (source) => {
      const conds = { burst_mode: 1, shockSource: id(source) }
      const hit = (exSpecialHit: number) =>
        anton(conds, [{ key: 'Grace', conds: { exSpecialHit } }]).dmg(key, bout)
      expect(hit(2) / hit(0)).toBeCloseTo(1.36, 8)
    }
  )

  it.each<[string, Record<string, number>, SquadMember[]]>([
    ['Burst Mode is off', {}, [{ key: 'Grace' }]],
    ['no squad member shares his Attribute or Faction', on, [{ key: 'Ellen' }]],
    ['he is alone', on, []],
    [
      'the chosen Agent left the squad',
      { ...on, shockSource: id('Grace') },
      [{ key: 'Koleda' }],
    ],
    [
      'the chosen Agent isn’t Electric',
      { ...on, shockSource: id('Koleda') },
      [{ key: 'Koleda' }],
    ],
  ])('is unlisted and 0 when %s', (_, conds, mates) => {
    const { formula, listed } = anton(conds, mates)
    expect(listed(key)).toEqual([])
    expect(formula(key, bout)).toBe(0)
  })

  it('needs no other Electric Agent', () => {
    const { dmg } = anton(on, [{ key: 'Koleda' }]) // Same Faction
    expect(dmg(key, bout) / dmg(key, shock)).toBeCloseTo(0.45, 8)
  })
})
