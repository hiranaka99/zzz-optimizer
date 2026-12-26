import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { describe, expect, it } from 'vitest'
import { wengineTagMapNodeEntries } from '../..'
import {
  conditionalEntries,
  own,
  ownBuff,
  type TagMapNodeEntries,
} from '../util'
import { listedTargetValue } from './listedTargetValue'
import { type CritMode, type SquadMember, squadCalculator } from './testSquad'

// Vivian's, Burnice's and Grace's Abloom deal a percentage of the original
// Anomaly, set per attribute. Phoenix's are fixed (phoenixAbloom.test.ts).
const hits = {
  Vivian: 'coreAbloomDmg',
  Burnice: 'exSpecialAbloomDmg',
  Grace: 'grenadeAbloomDmg',
} as const
type Owner = keyof typeof hits
const owners = Object.keys(hits) as Owner[]
const isOwner = (key: CharacterKey): key is Owner => key in hits

// Burnice's and Grace's need Potential Lv. 1. Vivian's doesn't change with it
const withAbloom = (
  key: Owner,
  build: Omit<SquadMember, 'key'> = {}
): SquadMember => ({
  key,
  potential: 1,
  ...build,
  conds: { ...build.conds, abloom: 1 },
})

const id = (key: CharacterKey) => Number(getCharacterMeta(key).id)

function squad(
  members: SquadMember[],
  critMode?: CritMode,
  extra: TagMapNodeEntries = []
) {
  const calc = squadCalculator(members, extra, critMode)
  return (key: CharacterKey, name: string) => listedTargetValue(calc, key, name)
}

/** One Agent per attribute the three sources cover, besides Wind */
const attributes = ['Vivian', 'Grace', 'Burnice', 'Piper', 'Miyabi'] as const

describe('Vivian’s, Burnice’s and Grace’s Abloom', () => {
  // Recorded from the combined hit at commit 7bbb8a10d, before the split, with
  // one source on: Lv60, skills 11, Core F, no gear, 953 DEF, 10% Fire RES.
  // Burnice's Physical share was the rounded 40% then
  it.each([
    [
      'Burnice',
      {},
      {
        Vivian: 3173.9823482475563,
        Grace: 2612.7629351436744,
        Burnice: 2542.969817021179,
        Piper: (2320.049736811045 / 0.4) * (3 / 7.13),
        Miyabi: 5715.8580423949625,
      },
    ],
    [
      'Grace',
      {},
      {
        Vivian: 3702.979406288815,
        Grace: 3048.223424334287,
        Burnice: 2966.7981198580424,
        Piper: 2900.062171013806,
        Miyabi: 6668.501049460789,
      },
    ],
    [
      'Vivian',
      {},
      {
        Vivian: 428.4521931032833,
        Grace: 411.0747017959382,
        Burnice: 400.0939178779989,
        Piper: 513.3110042694437,
        Miyabi: 1214.0482482046898,
      },
    ],
    [
      'Vivian',
      { mindscape: 2, potential: 6 },
      {
        Vivian: 1056.884447337524,
        Grace: 1014.0185206551301,
        Burnice: 1001.2350294896921,
        Piper: 1266.2099197816503,
        Miyabi: 2994.7535162589184,
      },
    ],
  ] as [Owner, Omit<SquadMember, 'key'>, Record<string, number>][])(
    'keep the value the combined hit had: %s %o',
    (owner, build, recorded) => {
      for (const key of attributes) {
        const mates = key === owner ? [] : [{ key }]
        const dmg = squad([withAbloom(owner, build), ...mates])
        expect(dmg(key, hits[owner]), key).toBeCloseTo(recorded[key], 6)
      }
    }
  )
})

describe('Which squad members list the hits', () => {
  // #404. A tagged share stands for any Abloom multiplier bonus. It must not
  // bring back the hit that added up every source.
  it('no Agent, without an active source', () => {
    for (const key of allCharacterKeys) {
      const calc = squadCalculator([
        {
          key,
          mindscape: 6,
          stats: [...ownBuff.combat.anom_mv_mult_.addWithDmgType('abloom', 1)],
        },
      ])
      const ablooms = calc
        .withTag({ src: key, dst: key })
        .listFormulas(own.listing.formulas)
        .filter(({ tag }) => tag.damageType2 === 'abloom')
        .map(({ tag }) => tag.name)
      expect(ablooms, key).toEqual(
        key === 'Aria' ? ['perfectPitchAbloomDmg'] : []
      )
    }
  })

  it('none, while the source’s own setting is off', () => {
    for (const owner of owners)
      for (const key of attributes) {
        const mates = attributes
          .filter((mate) => mate !== owner)
          .map((mate) => (isOwner(mate) ? withAbloom(mate) : { key: mate }))
        const dmg = squad([
          { key: owner, potential: 1, conds: { abloom: 0 } },
          ...mates,
        ])
        expect(() => dmg(key, hits[owner])).toThrow('Missing Optimize target')
      }
  })

  it('not Remielle, whose Lumiflux has no Anomaly', () => {
    const key = 'Remielle'
    const dmg = squad([...owners.map((owner) => withAbloom(owner)), { key }])
    for (const owner of owners) {
      expect(dmg(owner, hits[owner])).toBeGreaterThan(0)
      expect(() => dmg(key, hits[owner])).toThrow('Missing Optimize target')
    }
  })
})

// 3.4 kit text (HakushinData c89ce79): character/1331.json:1718, 0.32% per 10 AP
// at Core F, with Vivian's 118 AP; 1171.json:844; 1181.json:729 (#405)
describe('From Windswept', () => {
  it.each([
    ['Vivian', {}, 0.0032 * 11.8],
    ['Vivian', { mindscape: 2 }, 0.0032 * 11.8 * 1.3 * 1.15],
    ['Vivian', { potential: 6 }, 0.0032 * 11.8 * 1.65],
    ['Burnice', {}, 0.24],
    ['Grace', {}, 0.28],
  ] as [Owner, Omit<SquadMember, 'key'>, number][])(
    '%s’s hit at %o is %d of the original',
    (owner, build, share) => {
      const key = 'Roxy'
      const dmg = squad([withAbloom(owner, build), { key }], 'nonCrit')
      expect(dmg(key, 'anomalyDmgInst')).toBeGreaterThan(0)
      expect(dmg(key, hits[owner]) / dmg(key, 'anomalyDmgInst')).toBeCloseTo(
        share,
        8
      )
    }
  )
})

describe('Next to another Abloom source', () => {
  it.each([
    ['Vivian', 'Burnice'],
    ['Vivian', 'Grace'],
    ['Burnice', 'Grace'],
  ] as const)('%s’s and %s’s hits don’t change each other', (first, second) => {
    const damage = (a: number, b: number) =>
      squad([
        { key: first, mindscape: 2, potential: 1, conds: { abloom: a } },
        { key: second, mindscape: 2, potential: 1, conds: { abloom: b } },
        { key: 'Piper' },
        { key: 'Miyabi' },
      ])
    const both = damage(1, 1)
    const onlyFirst = damage(1, 0)
    const onlySecond = damage(0, 1)
    for (const key of [first, second, 'Piper', 'Miyabi'] as const) {
      expect(both(key, hits[first])).toBe(onlyFirst(key, hits[first]))
      expect(both(key, hits[second])).toBe(onlySecond(key, hits[second]))
    }
  })

  // 3.4 char_Phoenix_gen.json: 40% CRIT DMG on the Basic and Ultimate Abloom,
  // and 40% DEF ignored at M6. Pairing in general: phoenixAbloom.test.ts
  it.each(owners)('%s’s hit has none of Phoenix’s Abloom bonuses', (owner) => {
    const damage = (mindscape: number, on: number) =>
      squad(
        [
          {
            key: 'Phoenix',
            mindscape,
            conds: { basicAbloom: on, ultAbloom: on, m4Abloom: on },
          },
          withAbloom(owner),
          { key: 'Piper' },
        ],
        'crit'
      )
    const off = damage(5, 0)
    const m5 = damage(5, 1)
    const m6 = damage(6, 1)
    expect(m5('Piper', 'basicAbloomDmg')).toBeGreaterThan(0)
    expect(m6('Piper', 'basicAbloomDmg')).toBeGreaterThan(
      m5('Piper', 'basicAbloomDmg')
    )
    for (const key of [owner, 'Piper'] as const) {
      expect(m5(key, hits[owner])).toBe(off(key, hits[owner]))
      expect(m6(key, hits[owner])).toBe(off(key, hits[owner]))
    }
  })
})

// Today's behaviour: the bonuses of the member whose Anomaly was triggered
// apply. It isn't confirmed in game that the W-Engine of an Agent who didn't
// trigger the Abloom raises it. #406 will check. Only that the hit rises is
// asserted, because #383 changes how the bonus multiplies.
it.each(owners)(
  'Frostfall Sickle’s Abloom bonus raises its wearer’s hit from %s',
  (owner) => {
    const damage = (stacks: number) =>
      squad(
        [
          withAbloom(owner),
          {
            key: 'Miyabi',
            stats: wengineTagMapNodeEntries({
              key: 'FrostfallSickle',
              level: 60,
              modification: 5,
              phase: 1,
            }),
          },
        ],
        'nonCrit',
        [
          conditionalEntries(
            'FrostfallSickle',
            'Miyabi',
            null
          )('specialUsed', stacks),
        ]
      )
    const off = damage(0)
    const on = damage(2)
    const ratio = (name: string) => on('Miyabi', name) / off('Miyabi', name)
    // The Ice DMG of the same stacks raises Freeze as well
    expect(ratio(hits[owner])).toBeGreaterThan(ratio('anomalyDmgInst'))
    expect(on(owner, hits[owner])).toBe(off(owner, hits[owner]))
  }
)

describe('Vivian’s Mindscape 2 and Potential', () => {
  const others: [CharacterKey, string][] = [
    ['Burnice', hits.Burnice],
    ['Grace', hits.Grace],
    ['Phoenix', 'basicAbloomDmg'],
    ['Velina', 'windAbloomDmg'],
    ['Aria', 'perfectPitchAbloomDmg'],
  ]
  const conds: Partial<Record<CharacterKey, Record<string, number>>> = {
    Phoenix: { basicAbloom: 1 },
    Velina: { windAbloom: 1, windContributor: id('Velina') },
    Aria: { abloomContributor: id('Aria') },
  }
  const damage = (
    build: Omit<SquadMember, 'key'>,
    mate: CharacterKey,
    on = 1
  ) =>
    squad(
      [
        { key: 'Vivian', ...build, conds: { abloom: on } },
        { key: mate, potential: 1, conds: conds[mate] ?? { abloom: 1 } },
        { key: 'Piper' },
      ],
      'nonCrit',
      [conditionalEntries('anomaly', 'Vivian', null)('windswept', 1)]
    )

  // 3.4 char_Vivian_gen.json, mindscapes.2: 130% of the original value and
  // 15% RES ignored. The game limits the RES ignore to Vivian's own trigger:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/JsonBytes/NewAbility/AvatarAbility/VivianAbility/Vivian_Talent_02.json#L17-L34
  it.each([
    ['Piper', 1.3 * 1.15],
    // The enemy has 10% Fire RES
    ['Burnice', (1.3 * (0.9 + 0.15)) / 0.9],
  ] as const)(
    'raise Vivian’s hit for %s by the M2 multiplier and RES ignore',
    (key, ratio) => {
      const [m1, m2] = [1, 2].map((mindscape) =>
        damage({ mindscape }, 'Burnice')
      )
      expect(m2(key, hits.Vivian) / m1(key, hits.Vivian)).toBeCloseTo(ratio, 8)
    }
  )

  it.each(others)(
    'leave Attribute Anomaly DMG and %s’s own Abloom unchanged',
    (mate, name) => {
      const base = damage({ mindscape: 1, potential: 1 }, mate)
      const m2 = damage({ mindscape: 2, potential: 1 }, mate)
      const off = damage({ mindscape: 2, potential: 1 }, mate, 0)
      const potential = damage({ mindscape: 1, potential: 6 }, mate)
      expect(m2('Piper', hits.Vivian)).toBeGreaterThan(
        base('Piper', hits.Vivian)
      )
      expect(potential('Piper', hits.Vivian)).toBeCloseTo(
        1.65 * base('Piper', hits.Vivian),
        6
      )
      const unchanged: [CharacterKey, string][] = [
        ['Vivian', 'anomalyDmgInst'],
        [mate, 'anomalyDmgInst'],
        ['Piper', 'anomalyDmgInst'],
        [mate, name],
      ]
      for (const [key, target] of unchanged) {
        const value = base(key, target)
        expect(value, `${key} ${target}`).toBeGreaterThan(0)
        expect(m2(key, target), `${key} ${target}`).toBe(value)
        expect(off(key, target), `${key} ${target}`).toBe(value)
        expect(potential(key, target), `${key} ${target}`).toBe(value)
      }
    }
  )

  // Potential Awakening raises the squad's Disorder DMG on purpose
  it('keep the M2 RES ignore off Disorder and Vortex', () => {
    const [m1, m2] = [1, 2].map((mindscape) => damage({ mindscape }, 'Burnice'))
    for (const name of ['disorderDmgInst_physical', 'vortexDmgInst_physical']) {
      expect(m1('Piper', name), name).toBeGreaterThan(0)
      expect(m2('Piper', name), name).toBe(m1('Piper', name))
    }
  })
})
