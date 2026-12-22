import { own } from '../util'
import { expectEnhancedFlatDmg } from './testEnhancedAttacks'
import { squad } from './testSquad'

const key = 'Harumasa'
const slash = [
  'DashAttackHitenNoTsuruSlash_0',
  'DashAttackHitenNoTsuruSlash_1',
  'DashAttackHitenNoTsuruSlash_2',
]
const ultimate = 'UltimateZanshin_0'
const chasingThunder = 'ChasingThunder_0'
const scatteredBlossoms = 'ZanshinScatteredBlossoms_0'

/** The CRIT Rate and CRIT DMG that a hit has beyond Harumasa's own stats */
function critBonus(hit: string, potential: number, gleaming_edge: number) {
  const member = { key, potential, conds: { gleaming_edge } } as const
  const [avg, crit, nonCrit] = (['avg', 'crit', 'nonCrit'] as const).map(
    (mode) => squad([member], [], mode).formula(key, `${hit}:standardDmg`)
  )
  const stats = squad([member])
  const critDmg = crit / nonCrit - 1
  return {
    crit_: (avg / nonCrit - 1) / critDmg - stats.final(key, 'crit_'),
    crit_dmg_: critDmg - stats.final(key, 'crit_dmg_'),
  }
}

// Core F gives 25% CRIT Rate, and 12% CRIT DMG per Gleaming Edge stack, up to 6.
// The base kit's text names only Slash, and the enhanced kit's adds Chasing
// Thunder and Ultimate (HakushinData c89ce79, character/1201.json:1933
// and 2010).
// The game checks `Harumasa_Upgrade_01` for the Ultimate, `ExQTE`:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/HarumasaAbility/Harumasa_UniqueSkill.json#L39-L59
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/HarumasaAbility/Harumasa_UniqueSkill.json#L159-L198
describe('Harumasa Core Passive CRIT buffs', () => {
  it.each([
    { potential: 0, stacks: 0, crit_dmg_: 0, buffed: slash },
    { potential: 0, stacks: 6, crit_dmg_: 0.72, buffed: slash },
    ...[1, 6].flatMap((potential) =>
      [
        { stacks: 0, crit_dmg_: 0 },
        { stacks: 1, crit_dmg_: 0.12 },
        { stacks: 6, crit_dmg_: 0.72 },
      ].map((row) => ({
        potential,
        ...row,
        buffed: [...slash, chasingThunder, ultimate, scatteredBlossoms],
      }))
    ),
  ])(
    'buff only $buffed at Potential Lv. $potential with $stacks Gleaming Edge',
    ({ potential, stacks, crit_dmg_, buffed }) => {
      for (const hit of buffed) {
        const bonus = critBonus(hit, potential, stacks)
        expect(bonus.crit_, hit).toBeCloseTo(0.25)
        expect(bonus.crit_dmg_, hit).toBeCloseTo(crit_dmg_)
      }
      const others = ['ChainAttackKaiHanare_0', 'DashAttackHitenNoTsuru_0']
      if (!potential) others.push(ultimate)
      for (const hit of others) {
        const bonus = critBonus(hit, potential, stacks)
        expect(bonus.crit_, hit).toBeCloseTo(0)
        expect(bonus.crit_dmg_, hit).toBeCloseTo(0)
      }
    }
  )
})

// Added by Potential Lv. 1 (HakushinData c89ce79, character/1201.json:1042-1071,
// 1224-1284 and 1315-1317)
describe('Harumasa enhanced-only hits', () => {
  const patrol = 'EXSpecialAttackNowhereToRunPatrol_0'
  const enhancedHits = [chasingThunder, patrol, scatteredBlossoms]
  const dimensions = ['anomBuildup', 'dazeBuildup', 'standardDmg']

  it.each([0, 1, 6])(
    'are available only from Potential Lv. 1 (Lv. %i)',
    (potential) => {
      const harumasa = squad([{ key, potential }])
      const listed = harumasa.calc
        .withTag({ src: key, dst: key })
        .listFormulas(own.listing.formulas)
      for (const hit of enhancedHits) {
        expect(
          listed
            .filter(({ tag }) => tag.name === hit)
            .map(({ tag }) => tag.q)
            .sort(),
          hit
        ).toEqual(potential ? dimensions : [])
        if (potential)
          expect(
            harumasa.formula(key, `${hit}:standardDmg`),
            hit
          ).toBeGreaterThan(0)
        else
          for (const q of dimensions)
            expect(harumasa.formula(key, `${hit}:${q}`), `${hit}:${q}`).toBe(0)
      }
    }
  )

  it('take flat DMG once, and only when unlocked', () => {
    expectEnhancedFlatDmg(key, enhancedHits)
  })
})
