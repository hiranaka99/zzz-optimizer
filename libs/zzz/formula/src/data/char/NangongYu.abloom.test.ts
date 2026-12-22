import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/char/NangongYu'
import { describe, expect, it } from 'vitest'
import { own, ownBuff } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { type SquadMember, squadCalculator } from './testSquad'
import { anomalyMultipliers } from './util'

const key = 'NangongYu' as const
const vibrato = 'vibratoAbloomDmg'
const modified = 'vibratoModifiedAbloomDmg'

/** Both sources active, with different stacks */
const both = { vibratoStacks: 4, vibratoModifiedStacks: 1 }

const nangongYu = (
  mindscape: number,
  conds: Record<string, number> = {}
): SquadMember => ({ key, mindscape, conds })

function squad(...members: SquadMember[]) {
  const calc = squadCalculator(members, [], 'nonCrit')
  return {
    dmg: (member: CharacterKey, name: string) =>
      listedTargetValue(calc, member, name),
    /** Nangong Yu's Abloom hits on `member`'s page, in listing order */
    listed: (member: CharacterKey) =>
      calc
        .withTag({ src: member, dst: member })
        .listFormulas(own.listing.formulas)
        .map(({ tag }) => tag.name!)
        .filter((name) => [vibrato, modified].includes(name)),
  }
}

// ZZZ 3.4: a fixed 450% or 500%, times (1 + 25% per stack), or 35% per Vibrato
// stack at M2. The game never uses the per-attribute percentages of the text.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/NangongYu_UniqueSkill.json#L731-L732
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/NangongYu_Talent_04.json#L606-L607
describe('Nangong Yu’s Abloom multipliers', () => {
  /** The hit's own multiplier, read off Nangong Yu's Corruption */
  const multiplier = (
    name: string,
    mindscape: number,
    conds: Record<string, number>
  ) => {
    const { dmg } = squad(nangongYu(mindscape, conds))
    return (
      (dmg(key, name) / dmg(key, 'anomalyDmgInst')) * anomalyMultipliers.ether
    )
  }

  it.each([
    [0, 1, 5.625],
    [0, 4, 9],
    [1, 4, 9],
    [2, 1, 6.075],
    [2, 4, 10.8],
    [6, 4, 10.8],
  ])('Vibrato at M%i with %i stacks: %f', (mindscape, stacks, expected) => {
    expect(
      multiplier(vibrato, mindscape, { vibratoStacks: stacks })
    ).toBeCloseTo(expected, 8)
  })

  // M2's stronger stacks are active at M6 too, but only for Vibrato
  it.each([
    [1, 6.25],
    [4, 10],
  ])('Vibrato: Modified at M6 with %i stacks: %f', (stacks, expected) => {
    expect(
      multiplier(modified, 6, { vibratoModifiedStacks: stacks })
    ).toBeCloseTo(expected, 8)
  })
})

// The text gives each attribute a percentage of the original Anomaly DMG, which
// is the fixed multiplier over the Anomaly's own.
describe.each([
  ['Vibrato', dm.core],
  ['Vibrato: Modified', dm.m6],
])('%s’s fixed multiplier', (_, { vibrato_abloom_mult, vibrato_abloom }) => {
  it.each(['ether', 'electric', 'fire', 'ice', 'wind'] as const)(
    'matches the text’s %s percentage',
    (attribute) => {
      expect(
        vibrato_abloom[attribute] * anomalyMultipliers[attribute]
      ).toBeCloseTo(vibrato_abloom_mult, 8)
    }
  )

  // 63% × 713% is 4.49 and 70% × 713% is 4.99
  it('matches the Physical percentage once rounded like the text', () => {
    const percentage = (100 * vibrato_abloom_mult) / anomalyMultipliers.physical
    expect(Math.round(percentage)).toBeCloseTo(100 * vibrato_abloom.physical, 8)
  })
})

describe('Which of Nangong Yu’s Abloom hits are listed', () => {
  it.each([
    ['nothing while the stacks are unset', 6, {}, []],
    [
      'nothing at 0 stacks',
      6,
      { vibratoStacks: 0, vibratoModifiedStacks: 0 },
      [],
    ],
    ['only Vibrato with Vibrato stacks', 6, { vibratoStacks: 1 }, [vibrato]],
    [
      'only Vibrato: Modified with its own stacks',
      6,
      { vibratoModifiedStacks: 1 },
      [modified],
    ],
    ['both with stacks of both', 6, both, [vibrato, modified]],
    ['no Vibrato: Modified below M6', 5, both, [vibrato]],
  ] as [string, number, Record<string, number>, string[]][])(
    '%s',
    (_, mindscape, conds, expected) => {
      const { listed } = squad(nangongYu(mindscape, conds), { key: 'Piper' })
      for (const member of [key, 'Piper'] as const)
        expect(listed(member).sort(), member).toEqual([...expected].sort())
    }
  )

  it('none for an Agent without an Attribute Anomaly', () => {
    const { listed } = squad(nangongYu(6, both), { key: 'Remielle' })
    expect(listed('Remielle')).toEqual([])
  })
})

describe('Nangong Yu’s Abloom hits on a teammate’s Anomaly', () => {
  // Miyabi's is Frost, which counts as Ice
  it.each([
    ['Vivian', 'ether'],
    ['Grace', 'electric'],
    ['Burnice', 'fire'],
    ['Piper', 'physical'],
    ['Ellen', 'ice'],
    ['Miyabi', 'ice'],
    ['Roxy', 'wind'],
  ] as const)(
    'use the same fixed multipliers for %s (%s)',
    (mate, attribute) => {
      const { dmg } = squad(nangongYu(6, both), { key: mate })
      const multiplier = (name: string) =>
        (dmg(mate, name) / dmg(mate, 'anomalyDmgInst')) *
        anomalyMultipliers[attribute]
      expect(multiplier(vibrato)).toBeCloseTo(10.8, 8)
      expect(multiplier(modified)).toBeCloseTo(6.25, 8)
    }
  )

  it('scale with that teammate’s stats, not Nangong Yu’s', () => {
    const stats = ownBuff.combat.atk_.add(1)
    const conds = nangongYu(6, both)
    const base = squad(conds, { key: 'Piper' })
    const mate = squad(conds, { key: 'Piper', stats: [stats] })
    const own = squad({ ...conds, stats: [stats] }, { key: 'Piper' })
    for (const name of [vibrato, modified]) {
      expect(mate.dmg('Piper', name)).toBeGreaterThan(base.dmg('Piper', name))
      expect(mate.dmg(key, name)).toBe(base.dmg(key, name))
      expect(own.dmg(key, name)).toBeGreaterThan(base.dmg(key, name))
      expect(own.dmg('Piper', name)).toBe(base.dmg('Piper', name))
    }
  })
})

describe('Nangong Yu’s Abloom hits next to other sources', () => {
  it('don’t change with each other’s stacks', () => {
    const damage = (vibratoStacks: number, vibratoModifiedStacks: number) =>
      squad(nangongYu(6, { vibratoStacks, vibratoModifiedStacks }), {
        key: 'Piper',
      })
    const base = damage(2, 2)
    for (const member of [key, 'Piper'] as const)
      for (const stacks of [0, 1, 4]) {
        expect(damage(2, stacks).dmg(member, vibrato)).toBe(
          base.dmg(member, vibrato)
        )
        expect(damage(stacks, 2).dmg(member, modified)).toBe(
          base.dmg(member, modified)
        )
      }
  })

  // M6 adds Phoenix's Abloom DEF ignore, and M2 Vivian's Abloom RES ignore
  it.each([
    [
      'Phoenix',
      6,
      ['basicAbloom', 'ultAbloom', 'm4Abloom'],
      ['basicAbloomDmg', 'ultAbloomDmg', 'm4AbloomDmg'],
    ],
    ['Vivian', 2, ['abloom'], ['coreAbloomDmg']],
  ] as const)(
    'neither change %s’s Abloom nor change with it',
    (mate, mindscape, settings, hits) => {
      const damage = (stacks: number, on: number) =>
        squad(
          nangongYu(6, {
            vibratoStacks: stacks,
            vibratoModifiedStacks: stacks,
          }),
          {
            key: mate,
            mindscape,
            conds: Object.fromEntries(settings.map((name) => [name, on])),
          },
          { key: 'Piper' }
        )
      const all = damage(4, 1)
      const nangongOnly = damage(4, 0)
      const mateOnly = damage(0, 1)
      for (const member of [key, mate, 'Piper'] as const) {
        for (const name of [vibrato, modified])
          expect(all.dmg(member, name)).toBe(nangongOnly.dmg(member, name))
        for (const name of hits)
          expect(all.dmg(member, name)).toBe(mateOnly.dmg(member, name))
      }
    }
  )
})
