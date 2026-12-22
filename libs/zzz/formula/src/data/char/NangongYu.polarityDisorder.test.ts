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

const key = 'NangongYu'
const target = 'polarityDisorder_dmg'

/**
 * Each choice's DMG attribute and its Disorder multiplier (× ATK) with 0s and 4s
 * of the Anomaly elapsed. Base + per second × time left: Burn 450% + 100%,
 * Shock and Corruption 450% + 125%, Assault and Shatter 450% + 7.5%, all over
 * 10s; Frost 600% + 75% over 20s; Wind 100% and Genesis Flare 450% flat.
 */
const choices = [
  ['fire', 'fire', 14.5, 10.5],
  ['electric', 'electric', 17, 12],
  ['ether', 'ether', 17, 12],
  ['physical', 'physical', 5.25, 4.95],
  ['ice', 'ice', 5.25, 4.95],
  ['frost', 'ice', 21, 18],
  ['wind', 'wind', 1, 1],
  ['genesisFlare', 'fire', 4.5, 4.5],
] as const
type Choice = (typeof choices)[number][0]
const attributes = [...new Set(choices.map(([, attribute]) => attribute))]

type Setup = {
  /** Unset when omitted */
  anomaly?: Choice
  /** The squad member whose controls set the Anomaly */
  setBy?: CharacterKey
  mindscape?: number
  time?: number
  stats?: SquadMember['stats']
  mates?: CharacterKey[]
  extra?: TagMapNodeEntries
}

/** By default with Burnice, whose Specialty activates the Additional Ability */
function build({
  anomaly,
  setBy = key,
  mindscape = 0,
  time = 0,
  stats,
  mates = ['Burnice'],
  extra = [],
}: Setup = {}) {
  const calc = squadCalculator(
    [{ key, mindscape, stats }, ...mates.map((key) => ({ key }))],
    [
      // No attribute resists: `squadCalculator` gives the enemy 10% Fire RES
      enemy.common.res_.fire.add(-0.1),
      ...[key, ...mates].map((member) =>
        conditionalEntries(
          'anomaly',
          member as CharacterKey,
          null
        )('anomTimePassed', time)
      ),
      ...(anomaly
        ? [
            conditionalEntries(
              'anomaly',
              setBy,
              null
            )(
              'enemyAnomaly',
              choices.findIndex(([choice]) => choice === anomaly) + 1
            ),
          ]
        : []),
      ...extra,
    ]
  )
  const view = (member: CharacterKey) =>
    calc.withTag({ src: member, dst: member })
  return {
    calc,
    view,
    hit: (name: string = target, member: CharacterKey = key) =>
      listedTargetValue(calc, member, name),
    /** How often the hit is listed */
    listed: view(key)
      .listFormulas(own.listing.formulas)
      .filter(({ tag }) => tag.name === target).length,
  }
}

// ZZZ 3.4 text, HakushinData c89ce79, character/1511.json: the Additional
// Ability (Dance Prowess) and Mindscape 2 (squad Chain Attacks) both trigger
// Polarity Disorder for 25% of the original Disorder DMG.
describe('Nangong Yu — Polarity Disorder', () => {
  it('deals 25% of the Disorder Nangong Yu deals by consuming Corruption', () => {
    for (const time of [0, 4, 40]) {
      const { hit } = build({ anomaly: 'ether', time })
      expect(hit()).toBeGreaterThan(0)
      expect(hit() / hit('disorderDmgInst_ether')).toBeCloseTo(0.25, 8)
    }
  })

  // Burnice is Anomaly, Sunna shares Nangong Yu's Faction, Anby is neither
  it.each([
    ['Burnice', 0, 1],
    ['Sunna', 0, 1],
    ['Anby', 0, 0],
    ['Anby', 1, 0],
    ['Anby', 2, 1],
    ['Anby', 6, 1],
    ['Burnice', 1, 1],
    ['Burnice', 2, 1],
    ['Burnice', 6, 1],
  ] as const)(
    'with %s at M%i, is listed %i time(s)',
    (mate, mindscape, times) => {
      const { listed, hit, view } = build({
        anomaly: 'ether',
        mates: [mate],
        mindscape,
      })
      expect(listed).toBe(times)
      if (times)
        expect(hit() / hit('disorderDmgInst_ether')).toBeCloseTo(0.25, 8)
      // A saved target scores nothing while the hit is unavailable
      else
        expect(
          view(key).compute(
            read(toTag({ sheet: key, name: target, dim: 'anomalyDmg' })!)
          ).val
        ).toBe(0)
    }
  )

  // One agent per Anomaly, whose own Disorder consumes it. M2, because not every
  // one of them activates the Additional Ability.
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
    'with %s, deals a quarter of %s’s Disorder of it, per ATK and AP',
    (anomaly, mate, ordinary) => {
      for (const time of [0, 4, 40]) {
        const { view, hit } = build({
          anomaly,
          mates: [mate],
          mindscape: 2,
          time,
        })
        const per = (member: CharacterKey, value: number) =>
          value /
          view(member).compute(own.final.atk).val /
          view(member).compute(own.final.anomProf).val
        expect(per(key, hit()) / per(mate, hit(ordinary, mate))).toBeCloseTo(
          0.25,
          8
        )
      }
    }
  )

  // Soldier 11 changes no Disorder and extends no Anomaly
  it.each(choices)(
    'with %s, follows that Disorder’s base and time bonus',
    (anomaly, _, fresh, after4s) => {
      const at = (setup: Setup) =>
        build({ mates: ['Soldier11'], mindscape: 2, ...setup }).hit()
      const unset = at({})
      expect(at({ anomaly }) / unset).toBeCloseTo(fresh / 17, 8)
      expect(at({ anomaly, time: 4 }) / unset).toBeCloseTo(after4s / 17, 8)
    }
  )

  it('means Electric when unset', () => {
    for (const time of [0, 4])
      expect(build({ time }).hit()).toBe(
        build({ time, anomaly: 'electric' }).hit()
      )
  })

  it.each([
    [undefined, 'electric'] as const,
    ...choices.map(([choice, attribute]) => [choice, attribute] as const),
  ])(
    'with %s, reads RES and DMG bonuses for %s only',
    (anomaly, hitAttribute) => {
      const base = build({ anomaly }).hit()
      for (const attribute of attributes) {
        const applies = attribute === hitAttribute
        const resist = build({
          anomaly,
          extra: [enemy.common.res_[attribute].add(0.3)],
        })
        const bonus = build({
          anomaly,
          stats: [ownBuff.combat.dmg_[attribute].add(0.5)],
        })
        expect(resist.hit() / base, attribute).toBeCloseTo(applies ? 0.7 : 1, 8)
        expect(bonus.hit() / base, attribute).toBeCloseTo(applies ? 1.5 : 1, 8)
      }
    }
  )

  it('counts as Disorder DMG', () => {
    const base = build({ anomaly: 'fire' })
    const buffed = build({
      anomaly: 'fire',
      stats: ownBuff.combat.buff_.addWithDmgType('disorder', 0.5),
    })
    for (const name of [target, 'disorderDmgInst_ether'])
      expect(buffed.hit(name) / base.hit(name), name).toBeCloseTo(1.5, 8)
  })

  // Anomaly Proficiency only scales the hit through its own multiplier. A part
  // added on top, as on Kafka's hits, would not double with the base DMG.
  it('has no Anomaly Proficiency part added on top', () => {
    const base = build()
    const doubled = build({ stats: [ownBuff.combat.anom_base_.add(1)] })
    expect(doubled.hit() / base.hit()).toBeCloseTo(2, 8)
  })

  // Kafka's hits have an Anomaly Proficiency part that doesn't follow the setting
  it.each([key, 'Kafka'] as const)(
    'shares one setting with Kafka, set by %s',
    (setBy) => {
      const mates: CharacterKey[] = ['Kafka']
      const unset = build({ mates })
      const wind = build({ mates, anomaly: 'wind', setBy })
      const kafkaHit = 'ult_polarityDisorder_dmg'
      expect(wind.hit()).toBeLessThan(unset.hit())
      expect(wind.hit(kafkaHit, 'Kafka')).toBeLessThan(
        unset.hit(kafkaHit, 'Kafka')
      )
      const other = build({
        mates,
        anomaly: 'wind',
        setBy: setBy === key ? 'Kafka' : key,
      })
      expect(wind.hit()).toBe(other.hit())
      expect(wind.hit(kafkaHit, 'Kafka')).toBe(other.hit(kafkaHit, 'Kafka'))
    }
  )

  it.each(choices)('with %s, changes no other listed value', (anomaly) => {
    const mates: CharacterKey[] = ['Aria', 'Burnice']
    const unset = build({ mates, mindscape: 6, time: 3 })
    const set = build({ mates, mindscape: 6, time: 3, anomaly })
    const values = ({ view }: typeof set, member: CharacterKey) =>
      view(member)
        .listFormulas(own.listing.formulas)
        .filter(({ tag }) => tag.name !== target)
        .map((formula) => [
          `${formula.tag.name}:${formula.tag.q}`,
          view(member).compute(formula).val,
        ])
    for (const member of [key, ...mates] as CharacterKey[]) {
      const before = values(unset, member)
      expect(before.length).toBeGreaterThan(20)
      expect(values(set, member)).toEqual(before)
    }
  })

  // Aria's Perfect Pitch triggers the same Polarity Disorder
  it('is listed once with Aria, on Nangong Yu only', () => {
    const { view, listed } = build({ mates: ['Aria'], mindscape: 2 })
    expect(listed).toBe(1)
    expect(
      view('Aria')
        .listFormulas(own.listing.formulas)
        .filter(({ tag }) => /polarityDisorder/i.test(tag.name ?? ''))
    ).toEqual([])
  })

  it.each([undefined, 'electric', 'frost', 'genesisFlare'] as const)(
    'scores a saved Optimize target as listed with %s',
    (anomaly) => {
      const { calc, hit } = build({ anomaly, time: 3 })
      const saved = read({
        ...toTag({ sheet: key, name: target, dim: 'anomalyDmg' })!,
        src: key,
        dst: key,
      })
      // The solver reads detached targets
      const [detached] = detach([saved], calc, () => undefined)
      expect(calc.compute(saved).val).toBe(hit())
      expect(calc.compute(detached).val).toBeCloseTo(hit(), 6)
    }
  )
})
