import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import { own } from '../util'
import { squad } from './testSquad'

const key = 'Yanagi'

/** What the Additional Ability toggle multiplies each buildup `member` lists by */
function gains(member: CharacterKey, mates: CharacterKey[]) {
  const buildups = (basic_hit: number) => {
    const { calc } = squad([
      { key, conds: { basic_hit } },
      ...mates.map((key) => ({ key })),
    ])
    const view = calc.withTag({ src: member, dst: member })
    return view
      .listFormulas(own.listing.formulas)
      .filter(({ tag }) => tag.q === 'anomBuildup')
      .map((hit) => [hit.tag.name!, view.compute(hit).val] as const)
  }
  const off = Object.fromEntries(buildups(0))
  return Object.fromEntries(
    buildups(1)
      .filter(([name]) => off[name])
      .map(([name, value]) => [name, value / off[name]])
  )
}

// The first 2 hits of each stance are Physical and build up nothing:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1221.json#L1558-L1571
const electricBasics = ['StanceJougen', 'StanceKagen'].flatMap((stance) =>
  [2, 3, 4].map((hit) => `${stance}_${hit}`)
)

// "When another character in your squad is an Anomaly character or shares the
// same attribute: After switching stances, when Yanagi hits an enemy with Basic
// Attack: Tsukuyomi Kagura, Electric Anomaly Buildup increases by 45% for 8s.":
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1221.json#L1724
// It applies to Yanagi alone, and only to hits tagged as Basic Attacks:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/YanagiAbility/Yanagi_MathSkill.json#L16-L25
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/YanagiAbility/Yanagi_MathSkill.json#L58-L78
// Grace is Anomaly and Electric, Anby only Electric, Jane only Anomaly
it.each(['Grace', 'Anby', 'Jane'] as const)(
  "with %s, raises only the buildup of Yanagi's Electric Basic Attacks by 45%",
  (mate) => {
    const result = gains(key, [mate])
    expect(Object.keys(result)).toEqual(
      expect.arrayContaining([
        ...electricBasics,
        'EXSpecialAttackGekkaRuten_0',
        'EXSpecialAttackGekkaRuten_1',
        'ChainAttackCelestialHarmony_0',
        'UltimateRaieiTenge_0',
      ])
    )
    for (const [name, gain] of Object.entries(result))
      expect(gain, name).toBeCloseTo(electricBasics.includes(name) ? 1.45 : 1)
  }
)

it("leaves an Electric teammate's buildup alone", () => {
  const result = gains('Grace', ['Grace'])
  expect(Object.keys(result)).toEqual(
    expect.arrayContaining([
      'BasicAttackHighPressureSpike_2',
      'EXSpecialAttackSuperchargedObstructionRemoval_0',
    ])
  )
  for (const [name, gain] of Object.entries(result))
    expect(gain, name).toBeCloseTo(1)
})

// Nicole is neither Anomaly nor Electric
it.each([[[]], [['Nicole']], [['Nicole', 'Ellen']]] as const)(
  'does nothing with only %j in the squad',
  (mates) => {
    const result = gains(key, [...mates])
    expect(Object.keys(result)).toEqual(expect.arrayContaining(electricBasics))
    for (const [name, gain] of Object.entries(result))
      expect(gain, name).toBeCloseTo(1)
  }
)
