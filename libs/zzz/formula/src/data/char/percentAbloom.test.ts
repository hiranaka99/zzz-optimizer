import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { describe, expect, it } from 'vitest'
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

// 3.4 HakushinData c89ce79, character/1181.json:729. These are the Pulse
// Grenade shares from the skill text. The discrepancy with the game table
// is still unresolved (see abloomShares in sheets/Grace.ts).
it.each([
  ['Vivian', 5.6],
  ['Grace', 2.8],
  ['Burnice', 7],
  ['Piper', 0.5],
  ['Miyabi', 0.7],
] as const)(
  'uses Grace’s Pulse Grenade share of %s’s Anomaly',
  (key, share) => {
    const mates = key === 'Grace' ? [] : [{ key }]
    const dmg = squad([withAbloom('Grace'), ...mates], 'nonCrit')
    expect(dmg(key, hits.Grace) / dmg(key, 'anomalyDmgInst')).toBeCloseTo(
      share,
      8
    )
  }
)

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
})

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
