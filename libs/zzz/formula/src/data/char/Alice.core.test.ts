import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { describe, expect, it } from 'vitest'
import { enemyAnomalies } from '../common/anomaly'
import { conditionalEntries, own } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { type CritMode, type SquadMember, squad } from './testSquad'

const key = 'Alice'
const tick = 'core_tick_dmg'
const assault = 'anomalyDmgInst'
const disorder = 'disorderDmgInst_physical'

// ZZZ 3.4, HakushinData c89ce79, character/1401.json:1620: "Alice deals
// additional DMG each 0.95s of its active duration, equal to 2.5% of the
// original Physical Anomaly DMG".
describe('Alice’s Core Passive tick', () => {
  it('is a hit of its own at 2.5% of her Assault, which stays at 100%', () => {
    const { calc } = squad([{ key }, { key: 'Jane' }])
    // Pinned from before the tick, with the old toggle off
    expect(listedTargetValue(calc, key, assault)).toBeCloseTo(6917.92, 2)
    expect(listedTargetValue(calc, 'Jane', assault)).toBeCloseTo(6506.95, 2)
    expect(listedTargetValue(calc, key, tick)).toBeCloseTo(172.95, 2)
  })

  it('is listed as Physical Anomaly DMG for Alice alone', () => {
    const { calc } = squad([{ key }, { key: 'Jane' }])
    const listed = (owner: CharacterKey) =>
      calc
        .withTag({ src: owner, dst: owner })
        .listFormulas(own.listing.formulas)
        .filter(({ tag }) => tag.name === tick)
        .map(({ tag }) => [tag.attribute, tag.damageType1])
    expect(listed(key)).toEqual([['physical', 'anomaly']])
    expect(listed('Jane')).toEqual([])
  })

  // The game's hooks for these match every Strike hit, the tick included:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Alice_Talent_02.json#L201-L215
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/JaneDoeAbility/JaneDoe_UniqueSkill.json#L439-L451
  it.each<[string, number, SquadMember[], SquadMember[], CritMode]>([
    [
      'Mindscape 2',
      1.15,
      [{ key, mindscape: 1 }],
      [{ key, mindscape: 2 }],
      'avg',
    ],
    [
      'Jane’s Assault CRIT',
      1.5,
      [{ key }, { key: 'Jane' }],
      [{ key }, { key: 'Jane', conds: { gnawed: 1 } }],
      'crit',
    ],
  ])('gains %s like her Assault', (_, gain, without, active, critMode) => {
    for (const hit of [assault, tick]) {
      const dmg = (members: SquadMember[]) =>
        listedTargetValue(squad(members, [], critMode).calc, key, hit)
      expect(dmg(active) / dmg(without), hit).toBeCloseTo(gain, 8)
    }
  })
})

// Physical Disorder is 450% plus 7.5% per second left (45000 and 750 in the
// Assault row):
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/BuffTemplateTb.json#L114-L150
// Alice adds 18% per second, up to 180% (HakushinData c89ce79,
// character/1401.json:1620). Jane's Gnawed adds 5s (character/1261.json:1948).
// That ordinary Disorder counts those 5s is assumed, not measured in game (see
// `anomalyDuration` in common/vortexTiming.ts).
describe('Alice’s Core Passive Disorder bonus', () => {
  const members = [key, 'Jane'] as const
  type Member = (typeof members)[number]

  /** `owner`'s Physical Disorder DMG Multiplier with the time passed set on `clocks` */
  function multiplier(
    owner: Member,
    gnawed: number,
    clocks: Partial<Record<Member, number>>
  ) {
    const dmg = (time: Partial<Record<Member, number>>) =>
      squad(
        [{ key }, { key: 'Jane', conds: { gnawed } }],
        Object.entries(time).map(([member, seconds]) =>
          conditionalEntries(
            'anomaly',
            member as Member,
            null
          )('anomTimePassed', seconds)
        )
      ).formula(owner, disorder)
    // Only the base is left once the Anomaly has run out for everyone
    return (dmg(clocks) / dmg({ Alice: 30, Jane: 30 })) * 4.5
  }

  describe.each(members)('on %s’s Disorder', (owner) => {
    const other = owner === key ? 'Jane' : key
    it.each([
      [0, 0, 7.05],
      [0, 5, 5.775],
      [0, 10, 4.5],
      [0, 15, 4.5],
      [1, 0, 7.425], // 15s left, 10s of them counted: +180%
      [1, 5, 7.05],
      [1, 10, 5.775],
      [1, 15, 4.5],
    ])('with Gnawed %i at %is reaches %f', (gnawed, time, expected) => {
      const both = { [owner]: time, [other]: time }
      expect(multiplier(owner, gnawed, both)).toBeCloseTo(expected, 8)
      // The page of one member sets only their own clock
      expect(multiplier(owner, gnawed, { [owner]: time })).toBeCloseTo(
        expected,
        8
      )
    })

    it('ignores the time passed set on the other member', () => {
      expect(multiplier(owner, 1, { [owner]: 5, [other]: 12 })).toBeCloseTo(
        7.05,
        8
      )
    })
  })

  // Kafka's Disorder hits consume the Anomaly set on the enemy
  it('raises Disorder hits that take Physical from the enemy, by their own clock', () => {
    const hit = (mate: CharacterKey, time: number) =>
      listedTargetValue(
        squad(
          [{ key: 'Kafka' }, { key: mate }],
          [
            conditionalEntries(
              'anomaly',
              'Kafka',
              null
            )('enemyAnomaly', enemyAnomalies.indexOf('physical') + 1),
            conditionalEntries(
              'anomaly',
              'Kafka',
              null
            )('anomTimePassed', time),
            conditionalEntries('anomaly', mate, null)('anomTimePassed', 2),
          ]
        ).calc,
        'Kafka',
        'core_lightningSurge_dmg'
      )
    const fromTimeLeft = (mate: CharacterKey) => hit(mate, 5) - hit(mate, 30)
    expect(fromTimeLeft('Alice') / fromTimeLeft('Piper')).toBeCloseTo(
      (7.5 + 18) / 7.5,
      8
    )
  })
})
