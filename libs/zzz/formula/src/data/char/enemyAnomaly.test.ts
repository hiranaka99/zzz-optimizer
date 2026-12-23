import { detach, read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { describe, expect, it } from 'vitest'
import { toTag } from '../../formulaRef'
import {
  conditionalEntries,
  enemy,
  own,
  ownBuff,
  type TagMapNodeEntries,
} from '../util'
import { listedTargetValue } from './listedTargetValue'
import {
  anomalyBuiltBy,
  type EnemyAnomalyChoice,
  enemyAnomalyChoices,
  ordinaryDisorders,
} from './testEnemyAnomaly'
import { type SquadMember, squadCalculator } from './testSquad'

const choices = enemyAnomalyChoices.map(([choice]) => choice)
const byChoice = <T>(value: (row: (typeof enemyAnomalyChoices)[number]) => T) =>
  Object.fromEntries(
    enemyAnomalyChoices.map((row) => [row[0], value(row)])
  ) as Record<EnemyAnomalyChoice, T>
/** The attribute each choice deals DMG in: Frost Ice, Genesis Flare Fire */
const dmgAttribute = byChoice(([, attribute]) => attribute)
/** Each choice's Disorder multiplier (× ATK) with its full duration left */
const freshDisorderMult = byChoice(([, , fresh]) => fresh)
const attributes = [...new Set(Object.values(dmgAttribute))]

const lightningSurges = [
  'core_lightningSurge_dmg',
  'basic_lightningSurge_dmg',
  'exSpecial_lightningSurge_dmg',
] as const
const m4 = 'm4_lightningSurge_dmg'
const polarityDisorders = [
  'basic_polarityDisorder_dmg',
  'ult_polarityDisorder_dmg',
] as const
const hits = [...lightningSurges, m4, ...polarityDisorders]

type Setup = {
  /** Unset when omitted */
  anomaly?: EnemyAnomalyChoice
  /** The squad member whose controls set the Anomaly */
  setBy?: CharacterKey
  /** Who the player says built it. The calculator picks when omitted */
  builder?: CharacterKey
  mindscape?: number
  core?: number
  time?: number
  stats?: SquadMember['stats']
  mates?: SquadMember[]
  extra?: TagMapNodeEntries
}

function kafka({
  anomaly,
  setBy = 'Kafka',
  builder,
  mindscape = 4,
  core,
  time = 0,
  stats,
  mates = [],
  extra = [],
}: Setup = {}) {
  const calc = squadCalculator(
    [{ key: 'Kafka', mindscape, core, stats }, ...mates],
    [
      // No attribute resists: `squadCalculator` gives the enemy 10% Fire RES
      enemy.common.res_.fire.add(-0.1),
      ...['Kafka' as const, ...mates.map(({ key }) => key)].map((key) =>
        conditionalEntries('anomaly', key, null)('anomTimePassed', time)
      ),
      ...(anomaly
        ? [
            conditionalEntries(
              'anomaly',
              setBy,
              null
            )('enemyAnomaly', choices.indexOf(anomaly) + 1),
          ]
        : []),
      ...(builder ? [anomalyBuiltBy(builder, setBy)] : []),
      ...extra,
    ]
  )
  const listed = calc
    .withTag({ src: 'Kafka', dst: 'Kafka' })
    .listFormulas(own.listing.formulas)
    .map(({ tag }) => tag.name)
  return {
    calc,
    listed,
    hit: (name: string, key: CharacterKey = 'Kafka') =>
      listedTargetValue(calc, key, name),
  }
}

/**
 * The Disorder and Anomaly Proficiency parts of each hit. An Anomaly Base DMG
 * bonus of 100% doubles the Disorder part only. The whole squad gets it, because
 * a teammate can have built the Anomaly.
 */
function parts(setup: Setup = {}) {
  const base = kafka(setup)
  const double = (stats: SquadMember['stats'] = []) => [
    ...stats,
    ownBuff.combat.anom_base_.add(1),
  ]
  const doubled = kafka({
    ...setup,
    stats: double(setup.stats),
    mates: setup.mates?.map((mate) => ({ ...mate, stats: double(mate.stats) })),
  })
  return Object.fromEntries(
    hits.map((name) => {
      const disorder = doubled.hit(name) - base.hit(name)
      return [name, { disorder, anomProf: base.hit(name) - disorder }]
    })
  )
}

describe('the Anomaly on the enemy, for Kafka’s Lightning Surge and Polarity Disorder', () => {
  // Values from before the setting existed (1422cff9d), at 20% Electric RES,
  // in the order of `hits`. Both Polarity Disorders share their numbers.
  it.each([
    [0, 0, [4133.056802, 1813.327358, 18182.125994, 0, 26938.210746]],
    [0, 4, [3801.548368, 1702.824547, 16524.583824, 0, 24175.640463]],
    [6, 0, [6135.006191, 3079.651238, 35981.48126, 33461.632552, 37430.173592]],
    [
      6,
      4,
      [5642.923359, 2915.623627, 33039.626811, 23619.975919, 33976.960738],
    ],
  ])(
    'keeps today’s Electric values when unset or Electric (M%i, %is elapsed)',
    (mindscape, time, values) => {
      const expected = [...values, values[4]]
      for (const anomaly of [undefined, 'electric' as const]) {
        const { hit, listed } = kafka({
          anomaly,
          mindscape,
          time,
          extra: [enemy.common.res_.electric.add(0.2)],
        })
        hits.forEach((name, i) => {
          if (expected[i]) expect(hit(name), name).toBeCloseTo(expected[i], 5)
          else expect(listed).not.toContain(name)
        })
      }
    }
  )

  it.each(enemyAnomalyChoices)(
    'replays the %s Disorder in all six hits, with its time bonus',
    (anomaly, _, full, after4s) => {
      const electric = parts()
      const fresh = parts({ anomaly })
      const elapsed = parts({ anomaly, time: 4 })
      for (const name of hits) {
        const before = electric[name]
        expect(before.disorder, name).toBeGreaterThan(0)
        expect(fresh[name].disorder / before.disorder, name).toBeCloseTo(
          full / 17,
          8
        )
        expect(elapsed[name].disorder / before.disorder, name).toBeCloseTo(
          after4s / 17,
          8
        )
        // The Anomaly Proficiency part follows neither
        for (const { anomProf } of [fresh[name], elapsed[name]])
          expect(anomProf, name).toBeCloseTo(before.anomProf, 5)
      }
    }
  )

  it.each(ordinaryDisorders)(
    'on %s built by %s, deals a quarter of their %s with Polarity Disorder',
    (anomaly, mate, ordinary) => {
      const mates = [{ key: mate }]
      for (const time of [0, 4, 40]) {
        const setup = { anomaly, builder: mate, mates, time }
        const { hit } = kafka(setup)
        expect(hit(ordinary, mate)).toBeGreaterThan(0)
        for (const name of polarityDisorders)
          expect(
            parts(setup)[name].disorder / hit(ordinary, mate),
            name
          ).toBeCloseTo(0.25, 8)
      }
    }
  )

  it.each([undefined, ...choices])(
    'reads RES and DMG bonuses for the attribute of %s only',
    (anomaly) => {
      const hitAttribute = dmgAttribute[anomaly ?? 'electric']
      const base = kafka({ anomaly })
      const baseParts = parts({ anomaly })
      for (const attribute of attributes) {
        const applies = attribute === hitAttribute
        const resist = kafka({
          anomaly,
          extra: [enemy.common.res_[attribute].add(0.3)],
        })
        const bonus = kafka({
          anomaly,
          stats: [ownBuff.combat.dmg_[attribute].add(0.5)],
        })
        const crit = kafka({
          anomaly,
          stats: [
            ownBuff.combat.anom_crit_[attribute].add(0.4),
            ownBuff.combat.anom_crit_dmg_[attribute].add(0.5),
          ],
        })
        const addlDisorder = parts({
          anomaly,
          stats: [ownBuff.combat.addl_disorder_[attribute].add(1)],
        })
        const mult = freshDisorderMult[anomaly ?? 'electric']
        for (const name of hits) {
          const label = `${name} ${attribute}`
          // M1: Lightning Surges ignore 15% RES
          const res = name.includes('lightningSurge') ? 1.15 : 1
          expect(resist.hit(name) / base.hit(name), label).toBeCloseTo(
            applies ? (res - 0.3) / res : 1,
            8
          )
          expect(bonus.hit(name) / base.hit(name), label).toBeCloseTo(
            applies ? 1.5 : 1,
            8
          )
          expect(crit.hit(name) / base.hit(name), label).toBeCloseTo(
            applies ? 1.2 : 1,
            8
          )
          expect(
            addlDisorder[name].disorder / baseParts[name].disorder,
            label
          ).toBeCloseTo(applies ? (mult + 1) / mult : 1, 8)
        }
      }
    }
  )

  it.each(choices.filter((choice) => choice !== 'electric'))(
    'keeps Kafka’s Mindscape effects with %s',
    (anomaly) => {
      const at = (mindscape: number) => kafka({ anomaly, mindscape })
      const [m0, m1, m3, m4Kafka, m5, m6] = [0, 1, 3, 4, 5, 6].map(at)
      // M1: +25% Disorder DMG on all, and Lightning Surges ignore 15% RES
      for (const name of lightningSurges)
        expect(m1.hit(name) / m0.hit(name), name).toBeCloseTo(1.25 * 1.15, 8)
      for (const name of polarityDisorders)
        expect(m1.hit(name) / m0.hit(name), name).toBeCloseTo(1.25, 8)
      expect(m3.listed).not.toContain(m4)
      expect(m4Kafka.listed).toContain(m4)
      expect(m4Kafka.hit(m4)).toBeGreaterThan(0)
      // M6: only Recitative's Lightning Surge ignores DEF
      expect(
        m6.hit('exSpecial_lightningSurge_dmg') /
          m5.hit('exSpecial_lightningSurge_dmg')
      ).toBeGreaterThan(1.05)
      for (const name of hits)
        if (name !== 'exSpecial_lightningSurge_dmg')
          expect(m6.hit(name), name).toBeCloseTo(m5.hit(name), 8)
    }
  )

  it.each(choices)(
    'leaves every other listed value alone with %s',
    (anomaly) => {
      const mates = [{ key: 'Burnice' }, { key: 'Miyabi' }] as const
      const unset = kafka({ mates: [...mates], time: 3 })
      const set = kafka({ mates: [...mates], time: 3, anomaly })
      const values = ({ calc }: typeof set, key: CharacterKey) => {
        const view = calc.withTag({ src: key, dst: key })
        return view
          .listFormulas(own.listing.formulas)
          .filter(({ tag }) => !(hits as string[]).includes(tag.name ?? ''))
          .map((target) => [
            `${target.tag.name}:${target.tag.q}`,
            view.compute(target).val,
          ])
      }
      for (const key of ['Kafka', 'Burnice', 'Miyabi'] as const) {
        const before = values(unset, key)
        expect(before.length).toBeGreaterThan(20)
        expect(values(set, key)).toEqual(before)
      }
    }
  )

  it.each([undefined, 'electric', 'frost', 'genesisFlare'] as const)(
    'scores saved Optimize targets as listed with %s',
    (anomaly) => {
      const { calc, hit } = kafka({ anomaly, time: 3 })
      for (const name of hits) {
        const tag = toTag({ sheet: 'Kafka', name, dim: 'anomalyDmg' })
        expect(tag, name).toBeDefined()
        // The solver reads detached targets
        const target = read({ ...tag!, src: 'Kafka', dst: 'Kafka' })
        const [detached] = detach([target], calc, () => undefined)
        expect(calc.compute(target).val, name).toBe(hit(name))
        expect(calc.compute(detached).val, name).toBeCloseTo(hit(name), 6)
      }
      const locked = kafka({ anomaly, mindscape: 3 }).calc
      const tag = toTag({ sheet: 'Kafka', name: m4, dim: 'anomalyDmg' })!
      expect(
        locked.withTag({ src: 'Kafka', dst: 'Kafka' }).compute(read(tag)).val
      ).toBe(0)
    }
  )

  it('is one enemy state, whichever squad member sets it', () => {
    const mates = [{ key: 'Burnice' as const }]
    const byKafka = kafka({ mates, anomaly: 'wind' })
    const byBurnice = kafka({ mates, anomaly: 'wind', setBy: 'Burnice' })
    const unset = kafka({ mates })
    for (const name of hits) {
      expect(byBurnice.hit(name), name).toBe(byKafka.hit(name))
      expect(byBurnice.hit(name), name).toBeLessThan(unset.hit(name))
    }
  })
})

// "The Disorder effect is calculated based on the original Anomaly"
// (tooltips_gen.json 3000003), which holds its builder's ATK, PEN, Anomaly
// Proficiency and DMG Bonus (1000023). Inferred from 3.4 captures of Yanagi's
// Polarity Disorder, the same engine action (#276, #280).
describe('whose stats Kafka’s Polarity Disorder uses', () => {
  const atk = [ownBuff.combat.atk.add(1000)]
  const anomProf = [ownBuff.combat.anomProf.add(300)]
  const ether = 'disorderDmgInst_ether'
  /** Aria builds Corruption, which Kafka can't */
  const withAria = (
    aria: SquadMember['stats'] = [],
    { mates = [], ...setup }: Setup = {}
  ): Setup => ({
    anomaly: 'ether',
    mates: [{ key: 'Aria', stats: aria }, ...mates],
    ...setup,
  })

  it.each([
    ['ATK', atk],
    ['Anomaly Proficiency', anomProf],
    ['PEN Ratio', [ownBuff.combat.pen_.add(0.3)]],
    ['DMG Bonus', [ownBuff.combat.dmg_.ether.add(0.5)]],
  ])(
    'rises by a quarter of what Aria’s %s adds to her Disorder',
    (_, stats) => {
      const base = kafka(withAria())
      const raised = kafka(withAria(stats))
      // M1's Disorder DMG Bonus, for the whole squad, is on both sides
      const gained = raised.hit(ether, 'Aria') - base.hit(ether, 'Aria')
      expect(gained).toBeGreaterThan(0)
      for (const name of polarityDisorders)
        expect(
          parts(withAria(stats))[name].disorder -
            parts(withAria())[name].disorder,
          name
        ).toBeCloseTo(gained / 4, 4)
    }
  )

  it('doesn’t follow Kafka’s ATK when Aria built the Anomaly', () => {
    const base = kafka(withAria())
    const raised = kafka(withAria([], { stats: atk }))
    for (const name of polarityDisorders)
      expect(raised.hit(name), name).toBeCloseTo(base.hit(name), 6)
  })

  // Velina's multipliers scaled Yanagi's own share in the captures
  it('scales Kafka’s Anomaly Proficiency share with Aria’s multipliers, not her ATK', () => {
    const share = (aria?: SquadMember['stats']) =>
      parts(withAria(aria)).ult_polarityDisorder_dmg.anomProf
    const bonus = [ownBuff.combat.common_dmg_.add(0.5)]
    const dmgMult = (aria?: SquadMember['stats']) =>
      kafka(withAria(aria))
        .calc.withTag({ src: 'Aria', dst: 'Aria', attribute: 'ether' })
        .compute(own.dmg.dmg_mult_).val
    expect(share(atk)).toBeCloseTo(share(), 5)
    expect(share(bonus) / share()).toBeCloseTo(dmgMult(bonus) / dmgMult(), 8)
    expect(share(bonus)).toBeGreaterThan(share())
  })

  it('adds a share of Kafka’s own Anomaly Proficiency, whoever built the Anomaly', () => {
    const base = parts(withAria())
    const raised = parts(withAria([], { stats: anomProf }))
    const ap = (stats: SquadMember['stats']) =>
      kafka(withAria([], { stats }))
        .calc.withTag({ src: 'Kafka', dst: 'Kafka' })
        .compute(own.final.anomProf).val
    for (const name of polarityDisorders) {
      expect(raised[name].disorder, name).toBeCloseTo(base[name].disorder, 5)
      expect(raised[name].anomProf / base[name].anomProf, name).toBeCloseTo(
        ap(anomProf) / ap([]),
        8
      )
    }
  })

  // Core Passive: +18% to the 100% multiplier of a non-Stunned enemy at base
  // level, +35% at level F (char_Kafka_gen.json:190 and :232)
  it('keeps Kafka’s Stun DMG Multiplier and Mindscape 1 bonus', () => {
    const at = (setup: Setup) => parts(withAria([], setup))
    for (const name of polarityDisorders) {
      expect(
        at({ core: 6 })[name].disorder / at({ core: 0 })[name].disorder,
        name
      ).toBeCloseTo(1.35 / 1.18, 8)
      const [m0, m1] = [0, 1].map((mindscape) =>
        kafka(withAria([], { mindscape })).hit(name)
      )
      expect(m1 / m0, name).toBeCloseTo(1.25, 8)
    }
  })

  it('uses Kafka’s own Disorder when she built the Anomaly', () => {
    const electric = 'disorderDmgInst_electric'
    const at = (setup: Setup = {}) => ({
      ...setup,
      anomaly: 'electric' as const,
      mates: [{ key: 'Yanagi' as const }],
    })
    // The calculator prefers her own Shock to Yanagi's
    for (const setup of [at(), at({ builder: 'Kafka' })])
      for (const stats of [[], atk, anomProf])
        for (const name of polarityDisorders)
          expect(
            parts({ ...setup, stats })[name].disorder /
              kafka({ ...setup, stats }).hit(electric),
            name
          ).toBeCloseTo(0.25, 8)
    const byYanagi = at({ builder: 'Yanagi' })
    expect(
      parts(byYanagi).ult_polarityDisorder_dmg.disorder /
        kafka(byYanagi).hit(electric, 'Yanagi')
    ).toBeCloseTo(0.25, 8)
  })
})
