import { detach, read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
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
  type EnemyAnomalyChoice,
  enemyAnomalyChoices,
  ordinaryDisorders,
} from './testEnemyAnomaly'
import { type SquadMember, squadCalculator } from './testSquad'

const key = 'NangongYu'
const target = 'polarityDisorder_dmg'

const attributes = [
  ...new Set(enemyAnomalyChoices.map(([, attribute]) => attribute)),
]

type Setup = {
  /** Unset when omitted */
  anomaly?: EnemyAnomalyChoice
  /** The squad member whose controls set the Anomaly */
  setBy?: CharacterKey
  /** Who the player says built it. The calculator picks when omitted */
  builder?: CharacterKey
  mindscape?: number
  time?: number
  stats?: SquadMember['stats']
  mates?: CharacterKey[]
  /** Extra entries by teammate */
  mateStats?: Partial<Record<CharacterKey, SquadMember['stats']>>
  extra?: TagMapNodeEntries
}

/** By default with Burnice, whose Specialty activates the Additional Ability */
function build({
  anomaly,
  setBy = key,
  builder,
  mindscape = 0,
  time = 0,
  stats,
  mates = ['Burnice'],
  mateStats = {},
  extra = [],
}: Setup = {}) {
  const calc = squadCalculator(
    [
      { key, mindscape, stats },
      ...mates.map((key) => ({ key, stats: mateStats[key] })),
    ],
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
              enemyAnomalyChoices.findIndex(([choice]) => choice === anomaly) +
                1
            ),
          ]
        : []),
      ...(builder
        ? [
            conditionalEntries(
              'anomaly',
              setBy,
              null
            )('enemyAnomalyBuilder', Number(getCharacterMeta(builder).id)),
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

  // M2, because not every one of them activates the Additional Ability. Miyabi's
  // is Frost and Sunbringer's Genesis Flare, each with its own multiplier.
  it.each(ordinaryDisorders)(
    'on %s built by %s, deals a quarter of their %s',
    (anomaly, mate, ordinary) => {
      for (const time of [0, 4, 40]) {
        const { hit } = build({
          anomaly,
          builder: mate,
          mates: [mate],
          mindscape: 2,
          time,
        })
        expect(hit(ordinary, mate)).toBeGreaterThan(0)
        expect(hit() / hit(ordinary, mate)).toBeCloseTo(0.25, 8)
      }
    }
  )

  // Alone, so that Nangong Yu's stats stand in for every builder
  it.each(enemyAnomalyChoices)(
    'with %s, follows that Disorder’s base and time bonus',
    (anomaly, _, fresh, after4s) => {
      const at = (setup: Setup) =>
        build({ mates: [], mindscape: 2, ...setup }).hit()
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
    ...enemyAnomalyChoices.map(
      ([choice, attribute]) => [choice, attribute] as const
    ),
  ])(
    'with %s, reads RES and DMG bonuses for %s only',
    (anomaly, hitAttribute) => {
      const base = build({ anomaly }).hit()
      // Burnice builds Burn, which stores the DMG Bonus. Nobody else here builds
      // the others, so Nangong Yu's stats stand in.
      const boost = (attribute: (typeof attributes)[number]) => {
        const stats = [ownBuff.combat.dmg_[attribute].add(0.5)]
        return anomaly === 'fire'
          ? { mateStats: { Burnice: stats } }
          : { stats }
      }
      for (const attribute of attributes) {
        const applies = attribute === hitAttribute
        const resist = build({
          anomaly,
          extra: [enemy.common.res_[attribute].add(0.3)],
        })
        const bonus = build({ anomaly, ...boost(attribute) })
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

  it.each(enemyAnomalyChoices)(
    'with %s, changes no other listed value',
    (anomaly) => {
      const mates: CharacterKey[] = ['Aria', 'Burnice']
      // With both Ablooms listed too
      const extra = ['vibratoStacks', 'vibratoModifiedStacks'].map((name) =>
        conditionalEntries(key, key, null)(name, 1)
      )
      const unset = build({ mates, mindscape: 6, time: 3, extra })
      const set = build({ mates, mindscape: 6, time: 3, extra, anomaly })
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
        for (const abloom of ['vibratoAbloomDmg', 'vibratoModifiedAbloomDmg'])
          expect(before.map(([name]) => name)).toContain(`${abloom}:anomalyDmg`)
        expect(values(set, member)).toEqual(before)
      }
    }
  )

  // Aria's Perfect Pitch triggers the same Polarity Disorder (1511.json:1483)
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

// "The Disorder effect is calculated based on the original Anomaly"
// (tooltips_gen.json 3000003), which holds its builder's ATK, PEN, Anomaly
// Proficiency and DMG Bonus (1000023). 3.4 captures of Yanagi's Polarity
// Disorder, the same engine action, scale with the builder's ATK (#276, #280).
describe('Nangong Yu — whose Anomaly Polarity Disorder uses', () => {
  const buffed = [
    ownBuff.combat.atk.add(1000),
    ownBuff.combat.anomProf.add(300),
  ]
  const withAria = (setup: Setup = {}) =>
    build({ anomaly: 'ether', mates: ['Aria'], ...setup })
  const ether = 'disorderDmgInst_ether'

  it('deals 25% of Aria’s Disorder and follows her ATK and AP', () => {
    const base = withAria()
    const raised = withAria({ mateStats: { Aria: buffed } })
    for (const { hit } of [base, raised])
      expect(hit() / hit(ether, 'Aria')).toBeCloseTo(0.25, 8)
    expect(base.hit()).toBeCloseTo(8387.29, 1)
    expect(raised.hit()).toBeCloseTo(44461.55, 1)
  })

  it('doesn’t follow Nangong Yu’s stats when Aria built the Anomaly', () => {
    const stats = [
      ...buffed,
      ownBuff.combat.pen_.add(0.3),
      ownBuff.combat.dmg_.ether.add(0.5),
    ]
    const raised = withAria({ stats })
    expect(raised.hit()).toBeCloseTo(withAria().hit(), 8)
    // They do raise Nangong Yu's own Disorder
    expect(raised.hit(ether)).toBeGreaterThan(withAria().hit(ether))
  })

  it('follows the PEN and DMG Bonus the Anomaly stored', () => {
    for (const stat of [
      ownBuff.combat.pen_.add(0.3),
      ownBuff.combat.pen.add(100),
      ownBuff.combat.dmg_.ether.add(0.5),
      ownBuff.combat.common_dmg_.add(0.5),
    ]) {
      const raised = withAria({ mateStats: { Aria: [stat] } })
      expect(raised.hit()).toBeGreaterThan(withAria().hit() * 1.05)
      expect(raised.hit() / raised.hit(ether, 'Aria')).toBeCloseTo(0.25, 8)
    }
  })

  it('uses Nangong Yu’s own Disorder when she built the Anomaly', () => {
    const own = withAria({ builder: key })
    expect(own.hit() / own.hit(ether)).toBeCloseTo(0.25, 8)
    expect(own.hit()).toBeLessThan(withAria().hit())
    const raised = withAria({ builder: key, mateStats: { Aria: buffed } })
    expect(raised.hit()).toBeCloseTo(own.hit(), 8)
    // Any member's controls set the builder
    const setByAria = withAria({ builder: key, setBy: 'Aria' })
    expect(setByAria.hit()).toBe(own.hit())
  })

  it('uses a builder of the selected Anomaly only', () => {
    // Burnice can't build Corruption, nor Miyabi Freeze or Sunbringer Burn
    const alone = withAria({ mates: ['Aria', 'Burnice'] })
    const invalid = withAria({ mates: ['Aria', 'Burnice'], builder: 'Burnice' })
    expect(invalid.hit()).toBe(alone.hit())
    const pairs = [
      ['ice', 'Miyabi'],
      ['fire', 'Sunbringer'],
    ] as const
    for (const [anomaly, mate] of pairs) {
      const at = (setup: Setup) =>
        build({ anomaly, mates: [mate], mindscape: 2, ...setup }).hit()
      expect(at({ mateStats: { [mate]: buffed } })).toBeCloseTo(at({}), 8)
      expect(at({ stats: buffed })).toBeGreaterThan(at({}))
    }
  })

  it('picks the Anomaly Agent first, whatever the squad order', () => {
    // Burnice is Anomaly, Soldier 11 Attack. Both build Burn.
    for (const mates of [
      ['Burnice', 'Soldier11'],
      ['Soldier11', 'Burnice'],
    ] as CharacterKey[][]) {
      const at = (builder?: CharacterKey) =>
        build({ anomaly: 'fire', mates, builder })
      const burn = 'disorderDmgInst_fire'
      expect(at().hit() / at().hit(burn, 'Burnice')).toBeCloseTo(0.25, 8)
      expect(
        at('Soldier11').hit() / at('Soldier11').hit(burn, 'Soldier11')
      ).toBeCloseTo(0.25, 8)
    }
  })

  it('counts the time since the Anomaly by Nangong Yu’s clock', () => {
    const at = (nangongYu: number, aria: number) =>
      squadCalculator(
        [{ key }, { key: 'Aria' }],
        [
          conditionalEntries('anomaly', key, null)('enemyAnomaly', 3),
          conditionalEntries('anomaly', key, null)('anomTimePassed', nangongYu),
          conditionalEntries('anomaly', 'Aria', null)('anomTimePassed', aria),
        ]
      )
    const hit = (nangongYu: number, aria: number) =>
      listedTargetValue(at(nangongYu, aria), key, target)
    expect(hit(4, 0)).toBeLessThan(hit(0, 0))
    expect(hit(0, 4)).toBe(hit(0, 0))
  })

  // Alice's Core Passive raises the squad's Assault Disorder with the time that
  // Assault has lasted, by the clock of the member dealing the hit.
  it('counts Alice’s Assault bonus by the same clock', () => {
    const at = (alice: number) => {
      const calc = squadCalculator(
        [{ key }, { key: 'Alice' }],
        [
          conditionalEntries('anomaly', key, null)('enemyAnomaly', 4),
          conditionalEntries('anomaly', key, null)('anomTimePassed', 4),
          conditionalEntries('anomaly', 'Alice', null)('anomTimePassed', alice),
        ]
      )
      return (member: CharacterKey, name: string) =>
        listedTargetValue(calc, member, name)
    }
    const hit = at(4)(key, target)
    expect(hit / at(4)('Alice', 'disorderDmgInst_physical')).toBeCloseTo(
      0.25,
      8
    )
    expect(at(0)(key, target)).toBeCloseTo(hit, 8)
    expect(at(0)('Alice', 'disorderDmgInst_physical')).not.toBeCloseTo(
      at(4)('Alice', 'disorderDmgInst_physical'),
      2
    )
  })

  it('counts Phoenix M2’s longer Burn only when Phoenix built it', () => {
    const at = (builder: CharacterKey, mindscape: number) =>
      listedTargetValue(
        squadCalculator(
          [{ key }, { key: 'Phoenix', mindscape }, { key: 'Burnice' }],
          [
            conditionalEntries('anomaly', key, null)('enemyAnomaly', 1),
            conditionalEntries('anomaly', key, null)('anomTimePassed', 4),
            conditionalEntries(
              'anomaly',
              key,
              null
            )('enemyAnomalyBuilder', Number(getCharacterMeta(builder).id)),
          ]
        ),
        key,
        target
      )
    expect(at('Phoenix', 2)).toBeGreaterThan(at('Phoenix', 1))
    expect(at('Burnice', 2)).toBeCloseTo(at('Burnice', 1), 8)
  })

  it('scores a saved Optimize target with Aria’s stats', () => {
    const { calc, hit } = withAria()
    const saved = read({
      ...toTag({ sheet: key, name: target, dim: 'anomalyDmg' })!,
      src: key,
      dst: key,
    })
    const [detached] = detach([saved], calc, () => undefined)
    expect(calc.compute(detached).val).toBeCloseTo(hit(), 6)
  })
})
