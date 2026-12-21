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
import { type SquadMember, squadCalculator } from './testSquad'

const choices = [
  'fire',
  'electric',
  'ether',
  'physical',
  'ice',
  'frost',
  'wind',
  'genesisFlare',
] as const
type Choice = (typeof choices)[number]

/** The attribute each choice deals DMG in: Frost Ice, Genesis Flare Fire */
const dmgAttribute = {
  fire: 'fire',
  electric: 'electric',
  ether: 'ether',
  physical: 'physical',
  ice: 'ice',
  frost: 'ice',
  wind: 'wind',
  genesisFlare: 'fire',
} as const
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
  anomaly?: Choice
  /** The squad member whose controls set the Anomaly */
  setBy?: CharacterKey
  mindscape?: number
  time?: number
  stats?: SquadMember['stats']
  mates?: SquadMember[]
  extra?: TagMapNodeEntries
}

function kafka({
  anomaly,
  setBy = 'Kafka',
  mindscape = 4,
  time = 0,
  stats,
  mates = [],
  extra = [],
}: Setup = {}) {
  const calc = squadCalculator(
    [{ key: 'Kafka', mindscape, stats }, ...mates],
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
 * bonus of 100% doubles the Disorder part only.
 */
function parts(setup: Setup = {}) {
  const base = kafka(setup)
  const doubled = kafka({
    ...setup,
    stats: [...(setup.stats ?? []), ownBuff.combat.anom_base_.add(1)],
  })
  return Object.fromEntries(
    hits.map((name) => {
      const disorder = doubled.hit(name) - base.hit(name)
      return [name, { disorder, anomProf: base.hit(name) - disorder }]
    })
  )
}

describe('the Anomaly on the enemy, for Kafka’s Lightning Surge and Polarity Disorder', () => {
  // Values from before the setting existed (1422cff9d), at 20% Electric RES
  it.each([
    [0, 0, [4133.056802377086, 1813.3273583195519, 18182.12599398045]],
    [0, 4, [3801.5483684242977, 1702.8245470019558, 16524.583824216512]],
    [6, 0, [6135.006191028486, 3079.6512378032376, 35981.48125955364]],
    [6, 4, [5642.923359379817, 2915.6236272536817, 33039.62681122627]],
  ])(
    'keeps today’s Electric values when unset or Electric (M%i, %is elapsed)',
    (mindscape, time, surges) => {
      const polarity = {
        0: { 0: 26938.21074640321, 4: 24175.64046346331 },
        6: { 0: 37430.173591676015, 4: 33976.96073800115 },
      }[mindscape]![time]!
      for (const anomaly of [undefined, 'electric' as const]) {
        const { hit } = kafka({
          anomaly,
          mindscape,
          time,
          extra: [
            enemy.common.res_.fire.add(0.1),
            enemy.common.res_.electric.add(0.2),
          ],
        })
        lightningSurges.forEach((name, i) => {
          expect(hit(name), name).toBeCloseTo(surges[i], 6)
        })
        for (const name of polarityDisorders)
          expect(hit(name), name).toBeCloseTo(polarity, 6)
        if (mindscape === 6)
          expect(hit(m4)).toBeCloseTo(
            time ? 23619.975919136126 : 33461.632552109506,
            6
          )
      }
    }
  )

  // Base + per second × duration: Burn 450% + 10 × 100%, Shock and Corruption
  // 450% + 10 × 125%, Assault and Shatter 450% + 10 × 7.5%, Frost 600% +
  // 20 × 75%, Wind 100%, Genesis Flare 450% with no time bonus.
  it.each([
    ['fire', 14.5, 10.5],
    ['electric', 17, 12],
    ['ether', 17, 12],
    ['physical', 5.25, 4.95],
    ['ice', 5.25, 4.95],
    ['frost', 21, 18],
    ['wind', 1, 1],
    ['genesisFlare', 4.5, 4.5],
  ] as const)(
    'replays the %s Disorder in all six hits: %f× ATK, %f× after 4s',
    (anomaly, full, after4s) => {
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

  // One agent per Anomaly, whose own Disorder consumes it
  it.each([
    ['fire', 'Soldier11', 'disorderDmgInst_fire'],
    ['electric', 'Anby', 'disorderDmgInst_electric'],
    ['ether', 'Nicole', 'disorderDmgInst_ether'],
    ['physical', 'Billy', 'disorderDmgInst_physical'],
    ['ice', 'Ellen', 'disorderDmgInst_ice'],
    ['frost', 'Miyabi', 'disorderDmgInst_frost'],
    ['wind', 'Velina', 'disorderDmgInst_wind'],
    ['genesisFlare', 'Sunbringer', 'disorderDmgInst_fire'],
  ] as const)(
    'deals 25%% of the ordinary %s Disorder with Polarity Disorder, per ATK and AP',
    (anomaly, mate, ordinary) => {
      const mates = [{ key: mate }]
      for (const time of [0, 4, 40]) {
        const { calc, hit } = kafka({ mates, time })
        const { disorder } = parts({ anomaly, mates, time })[
          'ult_polarityDisorder_dmg'
        ]
        const per = (key: CharacterKey, value: number) => {
          const view = calc.withTag({ src: key, dst: key })
          return (
            value /
            view.compute(own.final.atk).val /
            view.compute(own.final.anomProf).val
          )
        }
        expect(
          per('Kafka', disorder) / per(mate, hit(ordinary, mate))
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
        const mult = {
          fire: 14.5,
          electric: 17,
          ether: 17,
          physical: 5.25,
          ice: 5.25,
          frost: 21,
          wind: 1,
          genesisFlare: 4.5,
        }[anomaly ?? 'electric']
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
