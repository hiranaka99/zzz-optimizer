import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { describe, expect, it } from 'vitest'
import { conditionalEntries, ownBuff } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { type SquadMember, squad } from './testSquad'

// Lv60, Core F, from stats/Data/Characters/{Sunbringer,Soldier11}.json:7–34
const atk = {
  Sunbringer: 101 + 59 * 5.8479 + 180,
  Soldier11: 128 + 59 * 7.7554 + 228 + 75,
}
const anomProf = { Sunbringer: 77, Soldier11: 93 }
type FireAgent = keyof typeof atk

/** Lv60 Anomaly Level Multiplier × 10% Fire RES × 953 DEF, see `testSquad` */
const factors = 2 * 0.9 * (794 / (794 + 953))
const expected = (key: FireAgent, multiplier: number) =>
  ((atk[key] * anomProf[key]) / 100) * multiplier * factors
/** Soldier 11's 10% Fire DMG next to a Fire teammate, Soldier11.json abilityParams[1] */
const fireTeammate = { Sunbringer: 1, Soldier11: 1.1 }

// HakushinData character/1601.json: Genesis Flare "triggers a special Burn
// effect that deals an instance of Fire DMG". BuffTemplateTb gives that hit
// 500% (rows 1002 and 1012) and each Burn tick 50% (rows 2 and 12).
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1601.json#L13
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/BuffTemplateTb.json#L595-L631
it('gives Sunbringer’s Fire Anomaly ten times the DMG of an ordinary Burn tick', () => {
  const hit = (key: FireAgent, stats: SquadMember['stats'] = []) =>
    listedTargetValue(squad([{ key, stats }]).calc, key, 'anomalyDmgInst')
  const burn = hit('Soldier11')
  expect(burn).toBeCloseTo(expected('Soldier11', 0.5), 6)
  expect(hit('Sunbringer')).toBeCloseTo(expected('Sunbringer', 5), 6)
  const matched = hit('Sunbringer', [
    ownBuff.combat.atk.add(atk.Soldier11 - atk.Sunbringer),
    ownBuff.combat.anomProf.add(anomProf.Soldier11 - anomProf.Sunbringer),
  ])
  expect(matched / burn).toBeCloseTo(10, 8)
})

// Abloom keeps taking its share of Burn's 50% from any Fire Anomaly. What it
// deals on Genesis Flare after the developers' fix is open (#466). Burnice's
// Tossing Method gives Fire 600% (HakushinData c89ce79, character/1171.json),
// so 300% ATK here. Aria's row is in Aria.test.ts.
it('leaves the shared Abloom table alone on Sunbringer’s Fire Anomaly', () => {
  const { calc } = squad([
    { key: 'Sunbringer' },
    { key: 'Burnice', potential: 1, conds: { abloom: 1 } },
  ])
  expect(
    listedTargetValue(calc, 'Sunbringer', 'exSpecialAbloomDmg')
  ).toBeCloseTo(expected('Sunbringer', 3), 6)
})

/** The shared Anomaly clock, `seconds` after the Anomaly was applied */
const elapsed = (src: CharacterKey, seconds: number) =>
  conditionalEntries('anomaly', src, null)('anomTimePassed', seconds)

// BuffTemplateTb: Genesis Flare's Vortex is 900% with 0 per second of the
// Anomaly left. Burn's (row 2) is 900% plus 50% per half second. Piper meets
// Burnice's Additional Ability, which adds 3s to Burn (Burnice.json
// abilityParams[1]).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/BuffTemplateTb.json#L40-L76
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/BuffTemplateTb.json#L595-L631
it.each([
  ['Sunbringer', [], [9, 9, 9]],
  ['Sunbringer', ['Burnice', 'Piper'], [9, 9, 9]],
  ['Soldier11', [], [19, 14, 9]],
  ['Soldier11', ['Burnice', 'Piper'], [22, 17, 12]],
] as const)(
  'settles %s’s own Fire Vortex next to %j at %j × ATK after 0s, 5s and 10s',
  (key, mates, multipliers) => {
    const fireDmg = mates.length ? fireTeammate[key] : 1
    const members = [key, ...mates].map((key) => ({ key }))
    for (const [i, multiplier] of multipliers.entries())
      expect(
        listedTargetValue(
          squad(members, [elapsed(key, i * 5)]).calc,
          key,
          'vortexDmgInst_fire'
        )
      ).toBeCloseTo(expected(key, multiplier) * fireDmg, 6)
  }
)

// Velina's selector takes the game ID. Tea Party (char_Velina_gen.json:245–246)
// raises Vortex DMG by 10%, and Windbite adds 150% at Core F (see
// velinaVortex.test.ts). Velina and Burnice meet Burnice's Additional Ability,
// so Burn lasts 13s there. Both listings must show the same hit.
const teaParty = 1.1
describe.each([
  ['Sunbringer', [9, 9, 9], [9, 9, 9]],
  ['Soldier11', [19, 14, 9], [22, 17, 12]],
] as const)('with %s as the Fire contributor', (key, plain, withBurnice) => {
  const id = Number(getCharacterMeta(key).id)
  const compare = (
    wind: SquadMember,
    seconds: number,
    mates: SquadMember[] = []
  ) => {
    const { calc } = squad(
      [wind, { key }, ...mates],
      [elapsed(wind.key, seconds)]
    )
    const shared = listedTargetValue(calc, wind.key, 'vortexDmgInst_fire')
    expect(shared).toBe(listedTargetValue(calc, key, 'vortexDmgInst_fire'))
    return shared
  }

  it.each([0, 1, 2])('settles Roxy’s Fire Vortex after %i × 5s', (i) => {
    expect(compare({ key: 'Roxy' }, i * 5)).toBeCloseTo(
      expected(key, plain[i]),
      6
    )
  })

  it.each([0, 1, 2])(
    'adds Windbite to Velina’s Fire Vortex next to Burnice after %i × 5s',
    (i) => {
      const velina = (spendWindbite: number) =>
        compare(
          {
            key: 'Velina',
            conds: { spendWindbite, vortexContributor: id },
          },
          i * 5,
          [{ key: 'Burnice' }]
        )
      const bonuses = fireTeammate[key] * teaParty
      expect(velina(0)).toBeCloseTo(expected(key, withBurnice[i]) * bonuses, 6)
      expect(velina(1)).toBeCloseTo(
        expected(key, withBurnice[i] + 1.5) * bonuses,
        6
      )
    }
  )
})
