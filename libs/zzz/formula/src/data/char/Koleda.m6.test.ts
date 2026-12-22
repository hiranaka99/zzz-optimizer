import { validateFormulaRef } from '../../savedTarget'
import { formulas } from '../testFormulas'
import {
  enemy,
  enemyDebuff,
  own,
  ownBuff,
  type TagMapNodeEntries,
} from '../util'
import { squad } from './testSquad'

const key = 'Koleda' as const
type Formula = keyof (typeof formulas)[typeof key] & string

/** The hits with an explosion, and their DMG Multiplier at skill level 16 */
const explosions = [
  ['EXSpecialAttackBoilingFurnace_1:standardDmg', 'exSpecial', 14.325],
  ['EXSpecialAttackBoilingFurnace_2:standardDmg', 'exSpecial', 15.756],
  ['ChainAttackNaturalDisaster_0:standardDmg', 'chain', 15.045],
  ['UltimateHammerquake_0:standardDmg', 'ult', 36.608],
  ['UltimateHammerquake_1:standardDmg', 'ult', 40.04],
] as const

/**
 * Koleda with skill levels of 16 at Mindscapes 5 and 6. The enemy has no DEF
 * and no Fire RES, so without DMG Bonuses a hit deals its Base DMG.
 */
const build = (
  mindscape: number,
  stats: TagMapNodeEntries = [],
  extra: TagMapNodeEntries = []
) =>
  squad(
    [
      {
        key,
        mindscape,
        skills: { basic: 12, dodge: 12, special: 12, assist: 12, chain: 12 },
        stats,
      },
    ],
    [enemy.common.def.add(-953), enemy.common.res_.fire.add(-0.1), ...extra],
    'nonCrit'
  )

/** The tags of the direct DMG targets that the sheet lists */
const listedDmg = ({ calc }: ReturnType<typeof build>) =>
  calc
    .withTag({ src: key, dst: key })
    .listFormulas(own.listing.formulas)
    .map(({ tag }) => tag)
    .filter(({ q }) => q === 'standardDmg')

// Mindscape 6 text, HakushinData c89ce79, character/1101.json:1955: "When EX
// Special Attack, Chain Attack, or Ultimate triggers an explosion that hits an
// enemy, it deals additional DMG equal to 360% of Koleda's ATK."
// The game adds it to the Base DMG of the explosions. The Chain Attack and the
// regular Ultimate split it between three explosions, and the Teamwork Ultimate
// gets all of it on its last hit:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/OokumaMariAbility/OokumaMari_Talent_04.json#L16-L69
describe("Koleda M6's explosion DMG", () => {
  it.each(explosions)(
    'raises the Base DMG of %s by 3.6 × ATK',
    (hit, _, mult) => {
      const [m5, m6] = [build(5), build(6)]
      const atk = m6.final(key, 'atk')
      expect(atk).toBeGreaterThan(0)
      expect(m5.formula(key, hit) / atk).toBeCloseTo(mult, 6)
      expect(m6.formula(key, hit) / atk).toBeCloseTo(mult + 3.6, 6)
    }
  )

  it('raises only Fire hits, each with the damage type of its skill', () => {
    const targets = listedDmg(build(6))
    for (const [hit, type] of explosions)
      expect(
        targets.find(({ name }) => `${name}:standardDmg` === hit),
        hit
      ).toMatchObject({ attribute: 'fire', damageType1: type })
  })

  it.each(explosions)(
    'scales with Fire and skill type bonuses on %s',
    (hit, type) => {
      /** What Mindscape 6 adds to the hit, as a share of ATK */
      const added = (
        stats: TagMapNodeEntries = [],
        extra: TagMapNodeEntries = []
      ) => {
        const [m5, m6] = [build(5, stats, extra), build(6, stats, extra)]
        return (
          (m6.formula(key, hit) - m5.formula(key, hit)) / m6.final(key, 'atk')
        )
      }
      const { dmg_ } = ownBuff.combat
      const fire = [dmg_.fire.add(0.3)]
      const ownType = dmg_.addWithDmgType(type, 0.2)
      const fireRes = [enemy.common.res_.fire.add(0.4)]
      const resRed = enemyDebuff.common.resRed_.fire.add(0.25)

      expect(added(fire)).toBeCloseTo(3.6 * 1.3, 6)
      expect(added(ownType)).toBeCloseTo(3.6 * 1.2, 6)
      expect(added([], fireRes)).toBeCloseTo(3.6 * 0.6, 6)
      expect(added([], [...fireRes, resRed])).toBeCloseTo(3.6 * 0.85, 6)
      expect(added([...fire, ...ownType], [...fireRes, resRed])).toBeCloseTo(
        3.6 * 1.5 * 0.85,
        6
      )

      // Bonuses that belong to other hits
      const otherTypes = (['basic', 'exSpecial', 'chain', 'ult'] as const)
        .filter((other) => other !== type)
        .flatMap((other) => dmg_.addWithDmgType(other, 0.2))
      expect(added([dmg_.physical.add(0.3), ...otherTypes])).toBeCloseTo(3.6, 6)
    }
  )

  it('changes nothing else, such as the EX Special hit without an explosion', () => {
    const [m5, m6] = [build(5), build(6)]
    const withBonus = explosions.map(([hit]): string => hit)
    const others = (Object.keys(formulas[key]) as Formula[]).filter(
      (name) => !withBonus.includes(name)
    )
    for (const name of [
      'EXSpecialAttackBoilingFurnace_0:standardDmg',
      'EXSpecialAttackBoilingFurnace_1:dazeBuildup',
      'SpecialAttackHammerTime_2:standardDmg',
      'BasicAttackSmashNBash_6:standardDmg',
      'DodgeCounterDontLookDownOnMe_0:standardDmg',
      'AssistFollowUpHammerBell_0:standardDmg',
    ] satisfies Formula[]) {
      expect(others).toContain(name)
      expect(m5.formula(key, name), name).toBeGreaterThan(0)
    }
    for (const name of others)
      expect(m6.formula(key, name), name).toBeCloseTo(m5.formula(key, name), 6)
  })
})

describe("Koleda M6's former standalone target", () => {
  it.each([0, 1, 2, 3, 4, 5, 6])(
    'is not listed at Mindscape %i, and every DMG target has an attribute',
    (mindscape) => {
      const targets = listedDmg(build(mindscape))
      expect(targets.map(({ name }) => name)).toContain('UltimateHammerquake_0')
      expect(targets.map(({ name }) => name)).not.toContain('m6_dmg')
      expect(targets.filter(({ attribute }) => !attribute)).toEqual([])
    }
  )

  it('is dropped from saved data', () => {
    const saved = (name: string) =>
      validateFormulaRef({ sheet: key, name, dim: 'standardDmg' })
    expect(saved('UltimateHammerquake_0')).toBeDefined()
    expect(saved('m6_dmg')).toBeUndefined()
  })
})
