import { expect, it } from 'vitest'
import { squad } from './testSquad'

const key = 'Harumasa'

const slashHits = [
  'DashAttackHitenNoTsuruSlash_0:standardDmg',
  'DashAttackHitenNoTsuruSlash_1:standardDmg',
  'DashAttackHitenNoTsuruSlash_2:standardDmg',
] as const
const chasingThunder = 'ChasingThunder_0:standardDmg'
const otherHits = [
  'DashAttackHitenNoTsuru_0:standardDmg',
  'UltimateZanshin_0:standardDmg',
] as const

const harumasa = (mindscape: number, electro_blitz: number) =>
  squad([{ key, potential: 1, mindscape, conds: { electro_blitz } }])

// Mindscape 2 raises "the DMG of Dash Attack: Hiten no Tsuru - Slash" by 50%
// (HakushinData c89ce79, character/1201.json:2036). The text names only Slash,
// but the game applies the bonus to every hit tagged `FinishingSlash`:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/HarumasaAbility/Harumasa_Talent_02.json#L42-L56
// Chasing Thunder carries that tag along with `FinishingSlash_Extra`, as shown
// in combat log B of #78. It is dealt by the last hit of a Slash, while the
// bonus is active:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Harumasa_Upgrade_01.json#L277-L298
it('gives Slash and Chasing Thunder 50% DMG at M2 with Electro Blitz', () => {
  const [on, off] = [harumasa(2, 1), harumasa(2, 0)]
  for (const hit of [...slashHits, chasingThunder] as const) {
    expect(off.formula(key, hit), hit).toBeGreaterThan(0)
    expect
      .soft(on.formula(key, hit) / off.formula(key, hit), hit)
      .toBeCloseTo(1.5)
  }
  for (const hit of otherHits) {
    expect(off.formula(key, hit), hit).toBeGreaterThan(0)
    expect(on.formula(key, hit), hit).toBe(off.formula(key, hit))
  }
})

it('gives no Electro Blitz bonus below M2 or with Electro Blitz off', () => {
  const base = harumasa(0, 0)
  for (const hit of [...slashHits, chasingThunder] as const) {
    expect(harumasa(1, 1).formula(key, hit), hit).toBe(base.formula(key, hit))
    expect(harumasa(2, 0).formula(key, hit), hit).toBe(base.formula(key, hit))
  }
})
