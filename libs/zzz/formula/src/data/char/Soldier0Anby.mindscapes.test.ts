import { describe, expect, it } from 'vitest'
import { squad } from './testSquad'

const key = 'Soldier0Anby'
const anby = (mindscape: number, markedWithSilverStar: 0 | 1) =>
  squad([{ key, mindscape, conds: { markedWithSilverStar } }], [], 'nonCrit')

// Values: ZZZ 3.4, HakushinData c89ce79, character/1381.json, Mindscapes 2 and 4.
// SilverAnby is the internal name. Its CRIT Rate has no target predicate:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/SilverAnbyAbility/SilverAnby_Talent_02.json#L10-L36
describe('Soldier 0 - Anby M2', () => {
  it.each([
    ['off', 0],
    ['on', 1],
  ] as const)(
    'adds 12 points of CRIT Rate with Silver Star %s',
    (_, silverStar) => {
      const critRate = (mindscape: number) =>
        anby(mindscape, silverStar).final(key, 'crit_')
      expect(critRate(2) - critRate(1)).toBeCloseTo(0.12, 8)
    }
  )

  it('gives the same CRIT Rate with Silver Star on and off', () => {
    const [off, on] = ([0, 1] as const).map((silverStar) =>
      anby(2, silverStar).final(key, 'crit_')
    )
    expect(on).toBeCloseTo(off, 8)
  })
})

// The enemy needs the `SilverAnby_TargetMarkShow` tag:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/SilverAnbyAbility/SilverAnby_Talent_03.json#L10-L26
describe('Soldier 0 - Anby M4', () => {
  // The enemy has 0% Electric RES, so ignoring 12% multiplies DMG by 1.12
  it.each([
    ['nothing with Silver Star off', 0, 1],
    ['12% Electric RES ignore with Silver Star on', 1, 1.12],
  ] as const)('gives direct hits %s', (_, silverStar, gain) => {
    for (const hit of [
      'standardDmgInst',
      'SpecialAttackAzureFlash_0:standardDmg',
      'EXSpecialAttackSunderingBolt_0:standardDmg',
      'ChainAttackLeapingThunderstrike_0:standardDmg',
    ] as const) {
      const m3 = anby(3, silverStar).formula(key, hit)
      const m4 = anby(4, silverStar).formula(key, hit)
      expect(m3, hit).toBeGreaterThan(0)
      expect(m4 / m3, hit).toBeCloseTo(gain, 8)
    }
  })
})
