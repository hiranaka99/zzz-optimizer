import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { conditionalEntries } from '../..'
import type { SquadMember } from '../char/testSquad'
import { ownBuff, type TagMapNodeEntries } from '../util'
import { bangbooSquad, type listedValues } from './testSquad'

// Its hits make up Emberburst, which must not get the factor again.
const sunbringerHits = { m2_BasicAttackThornbreak_uses: 1, maimInstances: 2 }

type Listed = ReturnType<typeof listedValues>

/** Each DMG is `factor` times as high, and nothing else changes. */
function expectFactor(factor: number, after: Listed, before: Listed) {
  expect([...after.dmg.keys()]).toEqual([...before.dmg.keys()])
  for (const [name, value] of before.dmg)
    expect(after.dmg.get(name), name).toBeCloseTo(value * factor, 6)
  expect(after.other).toEqual(before.other)
}

const windswept = conditionalEntries('anomaly', 'Velina', null)('windswept', 1)

// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/bangboo/54024.json#L249
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/bangboo/54025.json#L261
describe.each([
  ['Sleepwalkerboo', 1, 1.025, ['Sunbringer']],
  ['Sleepwalkerboo', 5, 1.05, ['Sunbringer']],
  ['PomPom', 1, 1.01, ['Kafka', 'Robin']],
  ['PomPom', 5, 1.02, ['Kafka', 'Robin']],
] as const)(
  '%s, Additional Ability Lv. %i',
  (key, additionalAbility, factor, named) => {
    // More DMG Bonus and Buff Bonus must not change the factor.
    it.each<[string, TagMapNodeEntries]>([
      ['nothing else', []],
      [
        'DMG Bonus and Buff Bonus',
        [ownBuff.combat.common_dmg_.add(0.4), ownBuff.combat.buff_.add(0.3)],
      ],
    ])('multiplies the DMG of the Agents it names, with %s', (_, stats) => {
      for (const main of named) {
        const members: SquadMember[] = [
          {
            key: main,
            stats,
            mindscape: 6,
            conds: main === 'Sunbringer' ? sunbringerHits : {},
          },
          { key: 'Velina' },
          { key: 'Billy' },
        ]
        const before = bangbooSquad(undefined, members, [windswept])
        const after = bangbooSquad({ key, additionalAbility }, members, [
          windswept,
        ])
        expect(before.hits(main).dmg.size).toBeGreaterThan(5)
        const emberburst = 'Sunbringer core_emberburst formula derivedDmg '
        if (main === 'Sunbringer')
          expect(before.hits(main).dmg.get(emberburst)).toBeGreaterThan(0)
        expectFactor(factor, after.hits(main), before.hits(main))
        expectFactor(1, after.hits('Billy'), before.hits('Billy'))
      }
    })
  }
)

it('multiplies a hit that has JuFufu’s Buff Bonus by the full factor', () => {
  const hits = (tigers_roar: number, bangboo?: { key: 'Sleepwalkerboo' }) =>
    bangbooSquad(bangboo, [
      { key: 'Sunbringer' },
      { key: 'JuFufu', potential: 6, conds: { tigers_roar } },
    ]).hits('Sunbringer')
  const before = hits(1)
  const plain = hits(0).dmg
  const ultimates = [...plain].filter(([name]) => name.includes(' Ultimate'))
  expect(ultimates.length).toBeGreaterThan(0)
  for (const [name, value] of ultimates)
    expect(before.dmg.get(name), name).toBeGreaterThan(value * 1.1)
  expectFactor(1.05, hits(1, { key: 'Sleepwalkerboo' }), before)
})

it('raises only Kafka’s and Robin’s own DMG if both are in the squad', () => {
  const members: SquadMember[] = [
    { key: 'Kafka' },
    { key: 'Robin' },
    { key: 'Yanagi' },
  ]
  const before = bangbooSquad(undefined, members)
  const after = bangbooSquad({ key: 'PomPom' }, members)
  expectFactor(1.02, after.hits('Kafka'), before.hits('Kafka'))
  expectFactor(1.02, after.hits('Robin'), before.hits('Robin'))
  expectFactor(1, after.hits('Yanagi'), before.hits('Yanagi'))
})

/** Compares a squad in which everyone has 5% Independent DMG Bonus with one without. */
function withAndWithout(
  main: CharacterKey,
  members: readonly SquadMember[],
  extra: TagMapNodeEntries = []
) {
  const listed = (bonus: TagMapNodeEntries) =>
    bangbooSquad(
      undefined,
      members.map((member) => ({
        ...member,
        stats: [...(member.stats ?? []), ...bonus],
      })),
      extra
    ).hits(main)
  return {
    before: listed([]),
    after: listed([ownBuff.combat.indep_dmg_.add(0.05)]),
  }
}

it.each(allCharacterKeys)('has it once in each DMG formula of %s', (key) => {
  const members = [...new Set<CharacterKey>([key, 'Yanagi', 'Velina'])]
  const { before, after } = withAndWithout(
    key,
    members.map((key) => ({
      key,
      mindscape: 6,
      potential: 6,
      conds: key === 'Sunbringer' ? sunbringerHits : {},
    })),
    [windswept]
  )
  // Lucy's guard boars are Bangboo of their own. They don't inherit it.
  const isBoar = (name: string) =>
    /^Lucy (GuardBoars|m6_dmg)/.test(name) && key === 'Lucy'
  for (const [name, value] of before.dmg)
    if (isBoar(name)) {
      expect(value).toBeGreaterThan(0)
      expect(after.dmg.get(name), name).toBe(value)
      before.dmg.delete(name)
      after.dmg.delete(name)
    }
  expectFactor(1.05, after, before)
})

const id = (key: CharacterKey) => Number(getCharacterMeta(key).id)

it.each<[string, string[], [SquadMember, ...SquadMember[]]]>([
  [
    'an Abloom from a teammate',
    ['basicAbloomDmg'],
    [{ key: 'Piper' }, { key: 'Phoenix', conds: { basicAbloom: 1 } }],
  ],
  [
    'Velina’s Wind Abloom',
    ['windAbloomDmg'],
    [{ key: 'Velina', conds: { windAbloom: 1 } }, { key: 'Piper' }],
  ],
  [
    'Aria’s Abloom from a teammate’s Anomaly',
    ['perfectPitchAbloomDmg'],
    [
      { key: 'Aria', conds: { abloomContributor: id('Piper') } },
      { key: 'Piper' },
    ],
  ],
  [
    'Luminize with both kinds of Voidflares',
    [
      'assist_luminize_dmg',
      'assist_specialLuminize_dmg',
      'assist_fullStoreLuminize_dmg',
    ],
    [
      {
        key: 'Remielle',
        mindscape: 1,
        conds: { prismatic: 1, storedVoidflares: 2 },
      },
      { key: 'Jane' },
    ],
  ],
  [
    'Yanagi’s Polarity Disorder of Windswept',
    ['disorderDmgInst_wind', 'vortexDmgInst_electric'],
    [
      { key: 'Velina' },
      { key: 'Yanagi', conds: { exSpecial_used: 1, polarityDisorder: 1 } },
    ],
  ],
  [
    'Anton’s repeated Shock',
    ['ability_shock_dmg'],
    [
      { key: 'Anton', conds: { burst_mode: 1, shockSource: id('Grace') } },
      { key: 'Grace' },
    ],
  ],
])('has it once in %s', (_, names, members) => {
  const [{ key }] = members
  const { before, after } = withAndWithout(key, members, [windswept])
  for (const name of names)
    expect(
      [...before.dmg].find(([hit]) => hit.split(' ')[1] === name)?.[1],
      name
    ).toBeGreaterThan(0)
  expectFactor(1.05, after, before)
})
