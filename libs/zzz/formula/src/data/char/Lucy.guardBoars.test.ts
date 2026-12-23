import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { describe, expect, it } from 'vitest'
import type { formulas } from '../testFormulas'
import {
  conditionalEntries,
  enemyDebuff,
  own,
  ownBuff,
  type TagMapNodeEntries,
  teamBuff,
} from '../util'
import { listedTargetValue } from './listedTargetValue'
import { type CritMode, type SquadMember, squad } from './testSquad'

const key = 'Lucy'

type Hit = keyof (typeof formulas)[typeof key] & string

const toArms: Hit[] = [
  'GuardBoarsToArms_0:standardDmg',
  'GuardBoarsToArms_1:standardDmg',
  'GuardBoarsToArms_2:standardDmg',
]
const spinningSwing: Hit = 'GuardBoarsSpinningSwing_0:standardDmg'
const explosion: Hit = 'm6_dmg'
const basicBoarHits = [...toArms, spinningSwing]
const boarHits = [...basicBoarHits, explosion]

const ladysBat: Hit = 'BasicAttackLadysBat_0:standardDmg' // Physical
const fireBat: Hit = 'BasicAttackLadysBat_2:standardDmg' // Fire
const exSpecial: Hit = 'EXSpecialAttackHomeRun_0:standardDmg' // Fire

type Setup = Omit<SquadMember, 'key'> & {
  /** Teammates. Billy (Attack, Physical) doesn't unlock her Additional Ability */
  mates?: readonly CharacterKey[]
  extra?: TagMapNodeEntries
  critMode?: CritMode
}

const lucy = ({ mates = ['Billy'], extra, critMode, ...build }: Setup = {}) =>
  squad(
    [{ key, mindscape: 6, ...build }, ...mates.map((mate) => ({ key: mate }))],
    extra,
    critMode
  )

const dmg = (hit: Hit, setup?: Setup) => lucy(setup).formula(key, hit)

/** How much `setup` multiplies a hit, compared to `base` */
const gain = (hit: Hit, setup: Setup, base: Setup = {}) =>
  dmg(hit, { ...base, ...setup }) / dmg(hit, base)

// "Another character shares the same Attribute or Faction or is a Rupture
// character": HakushinData c89ce79, character/1151.json:1773
const unlocking: readonly (readonly [CharacterKey, string])[] = [
  ['Soldier11', 'Fire'],
  ['Caesar', 'Sons of Calydon'],
  ['Yixuan', 'Rupture'],
]
const withAbility = { mates: ['Soldier11'] } as const satisfies Setup

describe("Lucy's Mindscape 6 explosion", () => {
  const listed = (mindscape: number) =>
    lucy({ mindscape })
      .calc.withTag({ src: key, dst: key })
      .listFormulas(own.listing.formulas)
      .filter(({ tag }) => tag.name === 'm6_dmg')

  it.each([0, 1, 2, 3, 4, 5])('deals nothing and is unlisted at M%i', (m) => {
    expect(dmg(explosion, { mindscape: m })).toBe(0)
    expect(listed(m)).toHaveLength(0)
  })

  // HakushinData c89ce79, character/1151.json:1822
  it("deals 300% of a boar's ATK as Fire DMG at M6", () => {
    expect(listed(6)).toHaveLength(1)
    const build = lucy({ critMode: 'nonCrit' })
    // 10% Fire RES and 953 DEF against a Lv. 60 Agent, see `squadCalculator`
    const expected = 3 * build.final(key, 'atk') * 0.9 * (794 / (794 + 953))
    expect(build.formula(key, explosion)).toBeCloseTo(expected)
    expect(listedTargetValue(build.calc, key, 'm6_dmg')).toBeCloseTo(expected)
    const resRed = (attribute: 'fire' | 'physical') =>
      gain(explosion, {
        extra: [enemyDebuff.common.resRed_[attribute].add(0.2)],
      })
    expect(resRed('fire')).toBeCloseTo(1.1 / 0.9)
    expect(resRed('physical')).toBeCloseTo(1)
  })
})

describe("Lucy's guard boars", () => {
  /** DEF Multiplier against 953 DEF, of which `counted` is left, minus `pen` */
  const def = (counted: number, pen = 0) => 794 / (794 + 953 * counted - pen)
  const penRatio = def(1 - 0.24) / def(1)
  const defIgn = def(1 - 0.2) / def(1)
  const resIgn = [1.2, 1.1 / 0.9] // 0% Physical and 10% Fire RES

  /**
   * Bonuses that Lucy has and a boar doesn't inherit, and how much they multiply
   * her own hits: Lady's Bat (Physical), Lady's Bat (Fire) and Home Run! (Fire).
   * Those without a number only have to raise all three.
   */
  const notInherited: Record<
    string,
    [stats: TagMapNodeEntries, ownGains?: [number, number, number]]
  > = {
    'Physical DMG': [[ownBuff.initial.dmg_.physical.add(0.3)], [1.3, 1, 1]],
    'Fire DMG': [[ownBuff.initial.dmg_.fire.add(0.3)], [1, 1.3, 1.3]],
    'Basic Attack DMG': [
      ownBuff.combat.dmg_.addWithDmgType('basic', 0.3),
      [1.3, 1.3, 1],
    ],
    'Fire Basic Attack DMG': [
      ownBuff.combat.dmg_.fire.addWithDmgType('basic', 0.3),
      [1, 1.3, 1],
    ],
    'Basic Attack skill DMG': [
      ownBuff.combat.dmg_.addWithSkillType('basicSkill', 0.3),
      [1.3, 1.3, 1],
    ],
    'DMG Bonus': [[ownBuff.combat.common_dmg_.add(0.2)], [1.2, 1.2, 1.2]],
    'Buff Bonus': [[ownBuff.combat.buff_.add(0.2)], [1.2, 1.2, 1.2]],
    'PEN Ratio': [
      [ownBuff.initial.pen_.add(0.24)],
      [penRatio, penRatio, penRatio],
    ],
    PEN: [
      [ownBuff.initial.pen.add(18)],
      [def(1, 18) / def(1), def(1, 18) / def(1), def(1, 18) / def(1)],
    ],
    'DEF ignore': [[ownBuff.combat.defIgn_.add(0.2)], [defIgn, defIgn, defIgn]],
    'direct DEF ignore': [
      [ownBuff.combat.direct_defIgn_.add(0.2)],
      [defIgn, defIgn, defIgn],
    ],
    'RES ignore': [
      [ownBuff.combat.resIgn_.add(0.2)],
      [resIgn[0], resIgn[1], resIgn[1]],
    ],
    'direct RES ignore': [
      [ownBuff.combat.direct_resIgn_.add(0.2)],
      [resIgn[0], resIgn[1], resIgn[1]],
    ],
    'flat DMG': [[ownBuff.combat.flat_dmg.add(1000)]],
    'additional DMG Multiplier': [[ownBuff.combat.addlMult_.add(1)]],
  }

  describe.each([0, 6])('at M%i', (mindscape) => {
    it.each(
      Object.entries(notInherited).map(
        ([bonus, [stats, ownGains]]) => [bonus, stats, ownGains] as const
      )
    )("don't inherit %s", (_, stats, ownGains) => {
      const base = { mindscape }
      // The explosion deals nothing before Mindscape 6
      for (const hit of mindscape < 6 ? basicBoarHits : boarHits)
        expect(gain(hit, { stats }, base), hit).toBeCloseTo(1, 8)
      ;[ladysBat, fireBat, exSpecial].forEach((hit, i) => {
        const ownGain = gain(hit, { stats }, base)
        if (ownGains) expect(ownGain, hit).toBeCloseTo(ownGains[i])
        else expect(ownGain, hit).toBeGreaterThan(1.001)
      })
    })
  })

  it('take RES reduction of their own attribute only', () => {
    const resRed = (hit: Hit, attribute: 'fire' | 'physical') =>
      gain(hit, { extra: [enemyDebuff.common.resRed_[attribute].add(0.2)] })
    for (const hit of basicBoarHits) {
      expect(resRed(hit, 'physical'), hit).toBeCloseTo(1.2)
      expect(resRed(hit, 'fire'), hit).toBeCloseTo(1, 8)
    }
  })

  it("don't gain a Stun DMG Multiplier that only her direct hits get", () => {
    const stunned = [conditionalEntries('enemy', key, null)('isStunned', 1)]
    const stats = [ownBuff.combat.direct_stun_.add(0.3)]
    const base = { extra: stunned }
    for (const hit of boarHits)
      expect(gain(hit, { stats }, base), hit).toBeCloseTo(1, 8)
    expect(gain(ladysBat, { stats }, base)).toBeCloseTo(1.8 / 1.5)
  })

  it('deal more against a debuffed enemy', () => {
    for (const hit of boarHits) {
      const isFire = hit === explosion
      expect(
        gain(hit, { extra: [enemyDebuff.common.defRed_.add(0.25)] }),
        hit
      ).toBeCloseTo(def(1 - 0.25) / def(1))
      expect(
        gain(hit, { extra: [enemyDebuff.common.resRed_.add(0.18)] }),
        hit
      ).toBeCloseTo(isFire ? 1.2 : 1.18)
      expect(
        gain(hit, { extra: [enemyDebuff.common.dmgInc_.add(0.1)] }),
        hit
      ).toBeCloseTo(1.1)
      expect(
        gain(hit, {
          extra: [conditionalEntries('enemy', key, null)('isStunned', 1)],
        }),
        hit
      ).toBeCloseTo(1.5)
    }
  })

  // "The direct DMG of the Attribute that triggered Contamination received by
  // the enemy" rises: HakushinData c89ce79, noun.json 3000010
  it("deal more of an enemy's Contaminated attribute", () => {
    const windswept = (attribute: number) => [
      conditionalEntries('anomaly', 'Velina', null)('windswept', 1),
      conditionalEntries(
        'anomaly',
        'Velina',
        null
      )('contaminatedAttribute', attribute),
    ]
    const velina = { mates: ['Velina'] } as const satisfies Setup
    const [fire, physical] = [1, 4].map((attribute) => ({
      extra: windswept(attribute),
    }))
    expect(gain(explosion, fire, velina)).toBeCloseTo(1.1)
    expect(gain(spinningSwing, fire, velina)).toBeCloseTo(1)
    expect(gain(explosion, physical, velina)).toBeCloseTo(1)
    expect(gain(spinningSwing, physical, velina)).toBeCloseTo(1.1)
  })

  describe('CRIT', () => {
    const panel = [
      ownBuff.initial.crit_.add(0.35), // 40% with the 5% she has
      ownBuff.initial.crit_dmg_.add(0.3), // 80% with the 50% she has
    ]
    const inCombat = [
      ownBuff.combat.crit_.add(0.2),
      ownBuff.combat.crit_dmg_.add(0.3),
    ]
    /** CRIT Multiplier of a hit: its DMG over the DMG of the same hit without a CRIT */
    const critMult = (hit: Hit, critMode: CritMode, setup: Setup) =>
      dmg(hit, { ...setup, critMode }) /
      dmg(hit, { ...setup, critMode: 'nonCrit' })

    it('stays at 0 without her Additional Ability', () => {
      for (const hit of boarHits)
        for (const critMode of ['avg', 'crit'] as const)
          expect(
            critMult(hit, critMode, {
              stats: [...panel, ...inCombat],
              conds: { cheerOn: 1 },
            }),
            hit
          ).toBeCloseTo(1, 8)
    })

    it.each(unlocking)('is her initial CRIT with %s (%s)', (mate) => {
      const setup = { mates: [mate], stats: [...panel, ...inCombat] }
      for (const hit of boarHits) {
        expect(critMult(hit, 'crit', setup), hit).toBeCloseTo(1.8)
        expect(critMult(hit, 'avg', setup), hit).toBeCloseTo(1 + 0.4 * 0.8)
      }
    })

    it('leaves her own hits their in-combat CRIT', () => {
      const setup = { ...withAbility, stats: [...panel, ...inCombat] }
      for (const hit of [ladysBat, exSpecial]) {
        expect(critMult(hit, 'crit', setup), hit).toBeCloseTo(2.1)
        expect(critMult(hit, 'avg', setup), hit).toBeCloseTo(1 + 0.6 * 1.1)
      }
    })

    it('caps the CRIT Rate at 100%', () => {
      const stats = [...panel, ownBuff.initial.crit_.add(1)]
      expect(
        critMult(spinningSwing, 'avg', { ...withAbility, stats })
      ).toBeCloseTo(1.8)
    })

    // HakushinData c89ce79, character/1151.json:1810
    it.each([
      [3, 1, 1.8],
      [4, 0, 1.8],
      [4, 1, 1.9],
    ])(
      'at M%i with Cheer On! at %i, multiplies a CRIT by %f',
      (mindscape, cheerOn, expected) => {
        const setup = {
          ...withAbility,
          mindscape,
          conds: { cheerOn },
          stats: panel,
        }
        for (const hit of basicBoarHits)
          expect(critMult(hit, 'crit', setup), hit).toBeCloseTo(expected)
      }
    )

    it("ignores Norma's squad DMG Bonus and in-combat CRIT DMG", () => {
      const norma = (enNahBarrage: number, crit_dmg_: number) =>
        squad([
          { key, mindscape: 6, conds: { cheerOn: 1 }, stats: panel },
          { key: 'Soldier11' },
          {
            key: 'Norma',
            conds: { enNahBarrage },
            stats: [teamBuff.combat.crit_dmg_.add(crit_dmg_)],
          },
        ])
      const [off, on] = [norma(0, 0), norma(1, 0.3)]
      for (const hit of boarHits)
        expect(on.formula(key, hit), hit).toBeCloseTo(off.formula(key, hit))
      expect(
        on.final(key, 'crit_dmg_') - off.final(key, 'crit_dmg_')
      ).toBeCloseTo(0.3)
      expect(on.final(key, 'common_dmg_')).toBeGreaterThan(
        off.final(key, 'common_dmg_')
      )
      expect(on.formula(key, ladysBat)).toBeGreaterThan(
        off.formula(key, ladysBat)
      )
    })
  })

  // Core F doubles Cheer On! for the boars: HakushinData c89ce79,
  // character/1151.json:1772
  it("scale with her ATK, plus the Core Passive's share of Cheer On!", () => {
    const setup = { critMode: 'nonCrit' } as const satisfies Setup
    const [off, on] = [0, 1].map((cheerOn) =>
      lucy({ ...setup, conds: { cheerOn } })
    )
    const atk = off.final(key, 'atk')
    const cheer = on.final(key, 'atk') - atk
    expect(cheer).toBeGreaterThan(0)
    for (const hit of boarHits)
      expect(on.formula(key, hit) / off.formula(key, hit), hit).toBeCloseTo(
        (atk + 2 * cheer) / atk
      )
    expect(on.formula(key, ladysBat) / off.formula(key, ladysBat)).toBeCloseTo(
      (atk + cheer) / atk
    )
  })

  // The setup and damage of combat log run_1793285730303_yqd51zn:
  // https://assets.analytics.moe/runs/run_1793285730303_yqd51zn/combat-log.json
  it.each([
    ['nonCrit', 0, 5319, 1167],
    ['crit', 0, 12085, 2650],
    ['nonCrit', 1, 9574, 2100],
    ['crit', 1, 21752, 4770],
  ] as const)(
    'match the logged %s DMG with Stunned at %i',
    (critMode, stunned, m6, swing) => {
      const start = lucy()
      const top = (stat: 'atk' | 'crit_' | 'crit_dmg_', value: number) =>
        ownBuff.initial[stat].add(value - start.initial(key, stat))
      const { final, formula } = lucy({
        ...withAbility,
        critMode,
        skills: { basic: 12 }, // Lv. 16 with Mindscapes 3 and 5
        conds: { cheerOn: 1 },
        stats: [
          top('atk', 2328),
          top('crit_', 0.578),
          top('crit_dmg_', 1.172),
          ownBuff.initial.pen.add(18),
          ownBuff.combat.atk_.add(0.16), // Ka-Boom the Cannon
          ownBuff.combat.crit_dmg_.add(0.3), // Norma's Drive Discs
          ownBuff.combat.common_dmg_.add(0.63),
        ],
        extra: [
          enemyDebuff.common.def.add(-0.2), // 952.8
          enemyDebuff.common.res_.fire.add(-0.1), // 0%
          enemyDebuff.common.stun_.add(0.3), // 1.8
          conditionalEntries('enemy', key, null)('isStunned', stunned),
        ],
      })
      expect(final(key, 'atk')).toBeCloseTo(3300.48)
      expect(final(key, 'crit_dmg_')).toBeCloseTo(1.572)
      expect(Math.abs(formula(key, explosion) - m6)).toBeLessThan(1)
      // The game deals Spinning Swing in 9 hits
      expect(Math.abs(formula(key, spinningSwing) / 9 - swing)).toBeLessThan(1)
    }
  )
})
