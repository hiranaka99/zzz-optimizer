import { read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { toTag, validateFormulaRef } from '../../formulaRef'
import { discTagMapNodeEntries } from '../../util'
import { defGain } from '../directIgnore/testIgnoreTable'
import { conditionalEntries, own, ownBuff, teamBuff } from '../util'
import { listedTargetValue } from './listedTargetValue'
import {
  expectEnhancedFlatDmg,
  expectExistingResultsUnchanged,
} from './testEnhancedAttacks'
import { type CritMode, type SquadMember, squad } from './testSquad'

const key = 'Jane'
const onslaught = 'EXSpecialAttackAerialSweepOnslaught_0'
const clearout = 'EXSpecialAttackAerialSweepClearout_0'
const salchow = 'BasicAttackSalchowJump_0'
const sixthHit = 'BasicAttackDancingBlades_5'
const dimensions = ['anomBuildup', 'dazeBuildup', 'standardDmg']

function jane(build: Omit<SquadMember, 'key'> = {}) {
  return squad([{ key, potential: 1, conds: { passion: 1 }, ...build }])
}

// ZZZ 3.4, HakushinData c89ce79, character/1261.json:1305-1360
// (1261031) and :277 (Passion's 25% Physical Anomaly Buildup Rate).
it.each([
  [1, 1, 5.951, 4.872],
  [6, 11, 11.361, 7.092],
])(
  'at Potential Lv. %i uses Special Attack Lv. %i regardless of Dodge',
  (potential, special, dmg, daze) => {
    const result = jane({ potential, skills: { special } })
    const otherDodge = jane({ potential, skills: { special, dodge: 2 } })
    // The reference hit uses 150% ATK with the same CRIT and enemy factors.
    expect(result.formula(key, `${onslaught}:standardDmg`)).toBeCloseTo(
      (result.formula(key, 'standardDmgInst') * dmg) / 1.5
    )
    expect(result.formula(key, `${onslaught}:dazeBuildup`)).toBeCloseTo(
      result.final(key, 'impact') * daze
    )
    expect(result.formula(key, `${onslaught}:anomBuildup`)).toBeCloseTo(
      4.9191 * (result.final(key, 'anomMas') / 100) * 1.25
    )
    for (const q of dimensions) {
      const name = `${onslaught}:${q}`
      expect(otherDodge.formula(key, name)).toEqual(result.formula(key, name))
    }
  }
)

// ZZZ 3.4, HakushinData c89ce79, character/1261.json:2043-2059.
it.each([3, 5])(
  'M%i adds two Special Attack levels to Onslaught',
  (mindscape) => {
    const boosted = jane({ mindscape, skills: { special: 5 } })
    const leveled = jane({ mindscape: mindscape - 1, skills: { special: 7 } })
    for (const q of dimensions) {
      const name = `${onslaught}:${q}`
      expect(boosted.formula(key, name)).toEqual(leveled.formula(key, name))
    }
  }
)

// ZZZ 3.4, HakushinData c89ce79, character/1261.json, Basic Attack: Salchow
// Jump: 1261007 at Potential Lv. 0 and 1261030 from Lv. 1.
it.each([
  [0, 1, 3.008, 2.292, 2.734],
  [0, 11, 5.748, 3.342, 2.734],
  [0, 12, 6.022, 3.447, 2.734],
  [1, 1, 4.821, 3.227, 3.6576],
  [1, 11, 9.211, 4.697, 3.6576],
  [6, 12, 9.65, 4.844, 3.6576],
])(
  'at Potential Lv. %i and Basic Attack Lv. %i uses that version of Salchow Jump',
  (potential, basic, dmg, daze, buildup) => {
    const { formula, final } = jane({ potential, skills: { basic }, conds: {} })
    // The reference hit uses 150% ATK with the same CRIT and enemy factors.
    expect(formula(key, `${salchow}:standardDmg`)).toBeCloseTo(
      (formula(key, 'standardDmgInst') * dmg) / 1.5
    )
    expect(formula(key, `${salchow}:dazeBuildup`)).toBeCloseTo(
      final(key, 'impact') * daze
    )
    expect(formula(key, `${salchow}:anomBuildup`)).toBeCloseTo(
      buildup * (final(key, 'anomMas') / 100)
    )
  }
)

it('leaves existing Jane results unchanged when Onslaught unlocks', () => {
  const locked = jane({ potential: 0 })
  const unlocked = jane()
  // Salchow Jump changes too, as tested above
  expectExistingResultsUnchanged(key, locked, unlocked, [onslaught, salchow])
})

// ZZZ 3.4, HakushinData c89ce79, character/1261.json:270-274, 1177-1181: the
// 6th hit of Dancing Blades and Clearout count as Dash Attacks from Potential Lv. 1.
it.each([0, 1, 6])(
  'applies each eligible DMG bonus once at Potential Lv. %i',
  (potential) => {
    const { dmg_, common_dmg_ } = ownBuff.combat
    const basic = dmg_.addWithDmgType('basic', 0.2)
    const ex = dmg_.addWithDmgType('exSpecial', 0.2)
    const dash = dmg_.addWithDmgType('dash', 0.5)
    const general = common_dmg_.add(0.4)
    const physical = dmg_.physical.add(0.1)
    const isDash = potential ? 0.5 : 0
    const base = jane({ potential })
    for (const [stats, sixthFactor, exFactor] of [
      [basic, 1.2, 1],
      [ex, 1, 1.2],
      [dash, 1 + isDash, 1 + isDash],
      [[general], 1.4, 1.4],
      [[physical], 1.1, 1.1],
      [
        [...basic, ...ex, ...dash, general, physical],
        1.7 + isDash,
        1.7 + isDash,
      ],
    ] as const) {
      const buffed = jane({ potential, stats: [...stats] })
      for (const [hit, factor] of [
        [sixthHit, sixthFactor],
        [clearout, exFactor],
        [onslaught, exFactor],
      ] as const) {
        const name = `${hit}:standardDmg`
        expect(buffed.formula(key, name), hit).toBeCloseTo(
          base.formula(key, name) * factor
        )
      }
    }
  }
)

it.each([
  ['dazeBuildup', ownBuff.combat.dazeInc_],
  ['anomBuildup', ownBuff.combat.anomBuildup_],
] as const)('counts both hits as Dash Attacks for %s too', (q, stat) => {
  for (const potential of [0, 1]) {
    const base = jane({ potential, conds: {} })
    const buffed = jane({
      potential,
      conds: {},
      stats: stat.addWithDmgType('dash', 0.5),
    })
    for (const hit of [sixthHit, clearout] as const)
      expect(
        buffed.formula(key, `${hit}:${q}`) / base.formula(key, `${hit}:${q}`),
        `${hit} at ${potential}`
      ).toBeCloseTo(potential ? 1.5 : 1)
  }
})

// Saved targets hold a sheet, name and dimension. Each hit keeps its own.
it('resolves saved targets of the hits that change with Potential', () => {
  for (const potential of [0, 1]) {
    const result = jane({ potential })
    for (const name of [salchow, sixthHit, clearout])
      for (const dim of dimensions) {
        const saved = validateFormulaRef({ sheet: key, name, dim })
        expect(saved, name).toEqual({ sheet: key, name, dim })
        const value = result.calc
          .withTag({ src: key, dst: key })
          .compute(read(toTag(saved)!)).val
        expect(value, name).toBeGreaterThan(0)
        expect(value, name).toBe(result.formula(key, `${name}:${dim}` as never))
      }
  }
})

// One bonus for Basic Attacks and Dash Attacks alike: 20% Daze and 20% DMG.
// ZZZ 3.4, HakushinData c89ce79, equipment/31200.json:5 and 32500.json:5.
it.each([
  ['ShockstarDisco', 'dazeBuildup'],
  ['PolarMetal', 'standardDmg'],
] as const)('applies four-piece %s once to the 6th hit', (set, q) => {
  for (const potential of [0, 1]) {
    const [base, buffed] = [2, 4].map((count) =>
      jane({ potential, stats: discTagMapNodeEntries({}, { [set]: count }) })
    )
    for (const [hit, factor] of [
      [sixthHit, 1.2],
      ['DashAttackPhantomThrust_0', 1.2],
      ['BasicAttackDancingBlades_4', 1.2],
      [clearout, potential ? 1.2 : 1],
    ] as const)
      expect(
        buffed.formula(key, `${hit}:${q}`) / base.formula(key, `${hit}:${q}`),
        `${hit} at ${potential}`
      ).toBeCloseTo(factor)
  }
})

it('applies flat DMG once only when Onslaught is unlocked and in Passion', () => {
  expectEnhancedFlatDmg(key, [onslaught], { passion: 1 })
})

// ZZZ 3.4, HakushinData c89ce79, character/1261.json:1183-1186, 2110-2170.
it('lists Onslaught once per dimension only in Passion from Potential Lv. 1', () => {
  for (const [potential, passion, available] of [
    [1, 1, true],
    [6, 1, true],
    [0, 1, false],
    [1, 0, false],
    [6, 0, false],
  ] as const) {
    const result = jane({ potential, conds: { passion } })
    const listed = result.calc
      .withTag({ src: key, dst: key })
      .listFormulas(own.listing.formulas)
    const channels = (hit: string) =>
      listed
        .filter(({ tag }) => tag.name === hit)
        .map(({ tag }) => tag.q)
        .sort()
    expect(channels(clearout)).toEqual(dimensions)
    expect(channels(onslaught)).toEqual(available ? dimensions : [])
    if (!available)
      for (const q of dimensions)
        expect(result.formula(key, `${onslaught}:${q}`)).toEqual(0)
  }
})

// 3.4, HakushinData c89ce79, character/1261.json:1948 (Gnawed) and 2037-2042
// (M2). Assault's CRIT DMG is 50%, plus 50% at M2.
describe.each([
  [0, 1.5],
  [2, 2],
])('Gnawed’s Assault CRIT at M%i', (mindscape, critFactor) => {
  const attack = (critMode: CritMode, gnawed = 1) =>
    squad(
      [{ key, mindscape, conds: { gnawed } }, { key: 'Piper' }],
      [],
      critMode
    )
  const crit = attack('crit')
  const nonCrit = attack('nonCrit')
  const avg = attack('avg')

  it.each([key, 'Piper'] as const)('crits %s’s Assault', (owner) => {
    const assault = nonCrit.formula(owner, 'anomalyDmgInst')
    expect(crit.formula(owner, 'anomalyDmgInst') / assault).toBeCloseTo(
      critFactor,
      8
    )
    // Core F: 40% + 0.16% per Anomaly Proficiency
    const rate = 0.4 + 0.0016 * avg.final(key, 'anomProf')
    expect(rate).toBeLessThan(1)
    expect(avg.formula(owner, 'anomalyDmgInst') / assault).toBeCloseTo(
      1 + rate * (critFactor - 1),
      8
    )
  })

  // Inferred, not measured (#305)
  it.each([key, 'Piper'] as const)('leaves %s’s Disorder out', (owner) => {
    const disorder = nonCrit.formula(owner, 'disorderDmgInst_physical')
    expect(disorder).toBeGreaterThan(0)
    for (const { formula } of [crit, avg])
      expect(formula(owner, 'disorderDmgInst_physical')).toBe(disorder)
  })
})

// Kafka's Lightning Surge and Polarity Disorder count as Disorder DMG of the
// Anomaly on the enemy (#386), so they turn Physical there.
it('leaves Kafka’s Disorder hits out when the enemy’s Anomaly is Physical', () => {
  const attack = (critMode: CritMode, enemyAnomaly: number) =>
    squad(
      [
        { key, mindscape: 2, conds: { gnawed: 1 } },
        { key: 'Kafka', mindscape: 4 },
      ],
      [
        conditionalEntries(
          'anomaly',
          'Kafka',
          null
        )('enemyAnomaly', enemyAnomaly),
      ],
      critMode
    ).calc
  // Positions in `enemyAnomalies`, from 1
  const [electric, physical] = [2, 4]
  const other = attack('nonCrit', electric)
  const nonCrit = attack('nonCrit', physical)
  const crit = attack('crit', physical)
  for (const name of [
    'core_lightningSurge_dmg',
    'basic_lightningSurge_dmg',
    'exSpecial_lightningSurge_dmg',
    'm4_lightningSurge_dmg',
    'basic_polarityDisorder_dmg',
    'ult_polarityDisorder_dmg',
  ]) {
    const base = listedTargetValue(nonCrit, 'Kafka', name)
    expect(base, name).toBeGreaterThan(0)
    // The hit follows the Physical choice
    expect(base, name).not.toBeCloseTo(
      listedTargetValue(other, 'Kafka', name),
      0
    )
    expect(listedTargetValue(crit, 'Kafka', name), name).toBe(base)
  }
})

// 3.4, HakushinData c89ce79, character/1261.json:2037-2042. 15% DEF ignore.
describe('M2’s DEF ignore', () => {
  const factor = defGain(0.15)
  const attack = (
    mindscape: number,
    teammates: SquadMember[] = [],
    critMode: CritMode = 'nonCrit'
  ) =>
    squad(
      [
        { key, mindscape, potential: 1, conds: { gnawed: 1, passion: 1 } },
        ...teammates,
      ],
      [],
      critMode
    )

  // Onslaught, Clearout and the 6th hit also count as Dash Attacks.
  it.each([
    'standardDmgInst',
    `${onslaught}:standardDmg`,
    `${clearout}:standardDmg`,
    `${sixthHit}:standardDmg`,
    'anomalyDmgInst',
  ])('applies once to %s', (hit) => {
    const [m1, m2] = [1, 2].map((m) => attack(m).formula(key, hit as never))
    expect(m2 / m1).toBeCloseTo(factor, 8)
  })

  // Yanagi turns the squad's Disorder into Polarity Disorder.
  it.each([0, 1, 2])(
    'leaves Jane’s Physical Disorder out with Polarity Disorder %i',
    (polarityDisorder) => {
      const [m1, m2] = [1, 2].map((m) =>
        attack(m, [{ key: 'Yanagi', conds: { polarityDisorder } }]).formula(
          key,
          'disorderDmgInst_physical'
        )
      )
      expect(m1).toBeGreaterThan(0)
      expect(m2).toBe(m1)
    }
  )

  it('gives teammates’ Assault the DEF ignore, but not their Disorder', () => {
    const [m1, m2] = [1, 2].map((m) => attack(m, [{ key: 'Piper' }]).formula)
    expect(
      m2('Piper', 'anomalyDmgInst') / m1('Piper', 'anomalyDmgInst')
    ).toBeCloseTo(factor, 8)
    const disorder = 'disorderDmgInst_physical'
    expect(m1('Piper', disorder)).toBeGreaterThan(0)
    expect(m2('Piper', disorder)).toBe(m1('Piper', disorder))
  })

  // #400 keeps both covered. Vortex is unconfirmed in game for Jane.
  it('keeps covering Jane’s Abloom and Vortex', () => {
    const teammates: SquadMember[] = [
      { key: 'Phoenix', conds: { basicAbloom: 1 } },
      { key: 'Roxy' },
    ]
    const m1 = attack(1, teammates)
    const m2 = attack(2, teammates)
    const m2Crit = attack(2, teammates, 'crit')
    for (const [hit, critDmg] of [
      // Phoenix's `basic_abloom_anom_crit_dmg_` adds 40%.
      ['basicAbloomDmg', 1.4],
      ['vortexDmgInst_physical', 1],
    ] as const) {
      const base = listedTargetValue(m1.calc, key, hit)
      expect(base).toBeGreaterThan(0)
      expect(listedTargetValue(m2.calc, key, hit) / base, hit).toBeCloseTo(
        factor,
        8
      )
      expect(listedTargetValue(m2Crit.calc, key, hit) / base, hit).toBeCloseTo(
        factor * (1 + critDmg),
        8
      )
    }
  })
})

// 3.4, HakushinData c89ce79, character/1261.json:1948, 2012-2015, 2037-2042.
it('lists each Core CRIT and M2 value once', () => {
  const { calc, final } = squad([
    { key, mindscape: 2, conds: { gnawed: 1 } },
    { key: 'Piper' },
  ])
  const view = calc.withTag({ src: key, dst: key })
  const buffs = view.listFormulas(own.listing.buffs)
  for (const [name, value] of [
    ['core_assault_crit_', 0.4 + 0.0016 * final(key, 'anomProf')],
    ['core_assault_crit_dmg_', 0.5],
    ['m2_defIgn_', 0.15],
    ['m2_assault_crit_dmg_', 0.5],
  ] as const) {
    const listed = buffs.filter(({ tag }) => tag.name === name)
    expect(listed, name).toHaveLength(1)
    expect(view.compute(listed[0]).val, name).toBeCloseTo(value, 8)
  }
})

// 3.4, HakushinData c89ce79, character/1261.json:2121-2170. The game config
// takes Jane's own Strike (Assault) hits only, without Vortex (Catalysis) and
// extra Anomaly hits such as Abloom:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/JaneDoe_Awaken_Math.json#L9-L49
describe('Awakened Potential: Lethal Dance', () => {
  const bonuses = [0, 0, 0.1, 0.15, 0.2, 0.25, 0.3]
  const attack = (
    potential: number,
    {
      mindscape = 0,
      gnawed = 1,
      critMode = 'avg' as CritMode,
      teammates = [] as SquadMember[],
    } = {}
  ) =>
    squad(
      [
        {
          key,
          mindscape,
          potential,
          conds: { gnawed },
          // Over 375 Anomaly Proficiency, Gnawed gives Assault 100% CRIT Rate
          stats: [ownBuff.combat.anomProf.add(500)],
        },
        ...teammates,
      ],
      [],
      critMode
    )

  // Gnawed's 50% Assault CRIT DMG, plus 50% at M2
  describe.each([
    [0, 1.5],
    [2, 2],
  ])('at M%i', (mindscape, critFactor) => {
    it.each([...bonuses.entries()])(
      'at Potential Lv. %i adds %f to Assault’s CRIT DMG',
      (potential, bonus) => {
        const assault = (critMode: CritMode) =>
          attack(potential, { mindscape, critMode }).formula(
            key,
            'anomalyDmgInst'
          )
        const nonCrit = assault('nonCrit')
        expect(nonCrit).toBeGreaterThan(0)
        for (const critMode of ['avg', 'crit'] as const)
          expect(assault(critMode) / nonCrit, critMode).toBeCloseTo(
            critFactor + bonus,
            8
          )
      }
    )
  })

  it.each([
    [0, 1.8 / 1.5],
    [2, 2.3 / 2],
  ])('at M%i raises Assault DMG by Lv. 6 as expected', (mindscape, gain) => {
    const [lv1, lv6] = [1, 6].map((potential) =>
      attack(potential, { mindscape }).formula(key, 'anomalyDmgInst')
    )
    expect(lv6 / lv1).toBeCloseTo(gain, 8)
  })

  it('gives nothing while Assault cannot crit', () => {
    const [lv1, lv6] = [1, 6].map((potential) =>
      attack(potential, { gnawed: 0 }).formula(key, 'anomalyDmgInst')
    )
    expect(lv1).toBeGreaterThan(0)
    expect(lv6).toBe(lv1)
  })

  it.each([2, 3, 4, 5, 6])(
    'at Potential Lv. %i leaves every other Anomaly hit out',
    (potential) => {
      const others = (potential: number) => {
        const hit = (
          teammate: SquadMember,
          owner: CharacterKey,
          name: string
        ) =>
          listedTargetValue(
            attack(potential, { teammates: [teammate], critMode: 'crit' }).calc,
            owner,
            name
          )
        const phoenix = { key: 'Phoenix', conds: { basicAbloom: 1 } } as const
        return {
          teammateAssault: hit({ key: 'Piper' }, 'Piper', 'anomalyDmgInst'),
          disorder: hit({ key: 'Piper' }, key, 'disorderDmgInst_physical'),
          vortex: hit({ key: 'Roxy' }, key, 'vortexDmgInst_physical'),
          abloom: hit(phoenix, key, 'basicAbloomDmg'),
        }
      }
      const before = others(1)
      for (const [name, dmg] of Object.entries(before))
        expect(dmg, name).toBeGreaterThan(0)
      expect(others(potential)).toEqual(before)
    }
  )

  // Remielle's Voidflares fed by Jane's Physical buildup are not Assault.
  it('leaves Remielle’s Physical Voidflares out', () => {
    const [lv1, lv6] = [1, 6].map((potential) => {
      const { calc } = attack(potential, {
        teammates: [
          {
            key: 'Remielle',
            conds: {
              voidflareContributor: Number(getCharacterMeta('Jane').id),
            },
          },
        ],
        critMode: 'crit',
      })
      const view = calc.withTag({ src: 'Remielle', dst: 'Remielle' })
      return view
        .listFormulas(own.listing.formulas)
        .filter(({ tag }) => tag.name?.endsWith('_luminize_dmg'))
        .map((hit) => view.compute(hit).val)
    })
    expect(lv1.length).toBeGreaterThan(0)
    for (const hit of lv1) expect(hit).toBeGreaterThan(0)
    expect(lv6).toEqual(lv1)
  })

  it.each([...bonuses.entries()])(
    'at Potential Lv. %i is listed once as %f, for Jane only',
    (potential, bonus) => {
      const { calc } = attack(potential, { teammates: [{ key: 'Piper' }] })
      const listed = (dst: CharacterKey) => {
        const view = calc.withTag({ src: dst, dst })
        return [own.listing.buffs, teamBuff.listing.buffs]
          .flatMap((listing) => view.listFormulas(listing))
          .filter(({ tag }) => tag.name === 'potential_assault_crit_dmg_')
          .map((buff) => view.compute(buff).val)
      }
      expect(listed(key)).toEqual([bonus])
      expect(listed('Piper')).toEqual([])
    }
  )
})
