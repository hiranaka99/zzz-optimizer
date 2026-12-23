import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { formulas } from '../testFormulas'
import { ownBuff } from '../util'
import { type CritMode, type SquadMember, squad } from './testSquad'

const key = 'Ellen'
type Build = Omit<SquadMember, 'key'>

const chargedScissors = 'DashAttackArcticAmbush_2'
/** Hits of the base kit that the Core Passive covers */
const baseKitHits = [
  chargedScissors,
  'BasicAttackFlashFreezeTrimming_0',
  'BasicAttackFlashFreezeTrimming_1',
  'BasicAttackFlashFreezeTrimming_2',
]
/** Hits that the Core Passive also covers from Potential Lv. 1 */
const enhancedKitHits = [
  'ChainAttackAvalanche_0',
  'UltimateEndlessWinter_0',
  'BasicAttackGlacialBladeWave_0',
  'BasicAttackGlacialBladeWave_1',
  'BasicAttackIcyBlade_0',
  'BasicAttackIcyBlade_1',
  'BasicAttackIcyBlade_2',
]
/** Every skill hit, `[ability]_[index]`, but the Defensive Assist's 0 DMG ones */
const allHits = Object.keys(formulas[key]).flatMap(
  (name) => name.match(/^(?!DefensiveAssist)(\w+):standardDmg$/)?.[1] ?? []
)

const dmg = (
  build: Build,
  hit: string,
  teammates: CharacterKey[] = [],
  critMode?: CritMode
) =>
  squad(
    [{ key, ...build }, ...teammates.map((key) => ({ key }))],
    [],
    critMode
  ).formula(key, `${hit}:standardDmg` as keyof (typeof formulas)[typeof key])

/** A hit's CRIT DMG above the 50% every Agent has */
const extraCritDmg = (build: Build, hit: string) =>
  dmg(build, hit, [], 'crit') / dmg(build, hit, [], 'nonCrit') - 1.5

// 50% at Core 0 and 100% at Core F: HakushinData c89ce79,
// character/1191.json:2126 and 2210 (Potential Lv. 0), 2224 and 2308 (Lv. 1+)
describe('Ellen’s Core Passive', () => {
  it.each([
    { potential: 0, core: 0, bonus: 0.5, covered: baseKitHits },
    { potential: 0, core: 6, bonus: 1, covered: baseKitHits },
    {
      potential: 1,
      core: 0,
      bonus: 0.5,
      covered: [...baseKitHits, ...enhancedKitHits],
    },
    {
      potential: 1,
      core: 6,
      bonus: 1,
      covered: [...baseKitHits, ...enhancedKitHits],
    },
    {
      potential: 6,
      core: 6,
      bonus: 1,
      covered: [...baseKitHits, ...enhancedKitHits],
    },
  ])(
    'at Potential Lv. $potential and Core $core gives $bonus CRIT DMG to the hits it covers only',
    ({ potential, core, bonus, covered }) => {
      expect(allHits).toEqual(expect.arrayContaining(covered))
      for (const hit of allHits)
        expect(extraCritDmg({ potential, core }, hit), hit).toBeCloseTo(
          covered.includes(hit) ? bonus : 0,
          8
        )
    }
  )
})

// 3% Ice DMG per stack, up to 10: HakushinData c89ce79,
// character/1191.json:2211 (Potential Lv. 0) and 2309 (Lv. 1+)
it.each<[string, CharacterKey, number, number]>([
  ['Stun', 'Koleda', 0, 1],
  ['Stun', 'Anby', 0, 1],
  ['Stun', 'Koleda', 1, 1.3],
  ['Stun', 'Anby', 6, 1.3],
  ['Ice', 'Soukaku', 0, 1.3],
  ['Ice', 'Soukaku', 1, 1.3],
  ['Victoria Housekeeping Co.', 'Rina', 0, 1.3],
  ['Victoria Housekeeping Co.', 'Rina', 1, 1.3],
  ['no condition', 'Nicole', 1, 1],
])(
  'a teammate for %s (%s) at Potential Lv. %i makes Ellen’s Additional Ability raise Ice DMG ×%d',
  (_, mate, potential, ratio) => {
    const [off, on] = [0, 10].map((ice_attacks) =>
      // Potential Lv. 2+ also adds CRIT DMG per stack: character/1191.json:2418
      dmg(
        { potential, conds: { ice_attacks } },
        'DodgeCounterReefRock_0',
        [mate],
        'nonCrit'
      )
    )
    // At 10 stacks, Potential Lv. 6 also ignores 10% Ice RES, against 0% RES:
    // character/1191.json:2458
    const resIgn = potential === 6 ? 1.1 : 1
    expect(on / off).toBeCloseTo(ratio * resIgn, 8)
  }
)

// +250%: HakushinData c89ce79, character/1191.json:2358. The game adds it to
// `Actor_AddedDamageRatio`, the DMG Bonus:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/EllenAbility/Ellen_Talent_04.json#L171-L189
describe('Ellen’s Mindscape 6', () => {
  const gain = (build: Build, hit: string) => {
    const [off, on] = [0, 1].map((feast_begins) =>
      dmg({ ...build, conds: { feast_begins } }, hit)
    )
    return on / off
  }

  it.each([
    [0, 3.5],
    [0.5, 4 / 1.5],
    [1, 2.25],
    [1.5, 2],
  ])(
    'with %d other DMG Bonus, The Feast Begins raises Charged Scissors DMG ×%d',
    (other, ratio) => {
      const stats = [ownBuff.combat.common_dmg_.add(other)]
      expect(gain({ mindscape: 6, stats }, chargedScissors)).toBeCloseTo(
        ratio,
        8
      )
    }
  )

  it('leaves every other hit alone, and does nothing at Mindscape 5', () => {
    for (const hit of allHits) {
      if (hit !== chargedScissors)
        expect(gain({ mindscape: 6 }, hit), hit).toBeCloseTo(1, 8)
      expect(gain({ mindscape: 5 }, hit), hit).toBeCloseTo(1, 8)
    }
  })
})
