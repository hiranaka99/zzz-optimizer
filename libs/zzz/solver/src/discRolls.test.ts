import type { DiscRarityKey } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import { describe, expect, test } from 'vitest'
import { remainingRolls, scoreRolls } from './discRolls'

const disc = (change: Partial<ICachedDisc> = {}): ICachedDisc => ({
  id: 'disc',
  setKey: 'AstralVoice',
  slotKey: '4',
  rarity: 'S',
  mainStatKey: 'atk_',
  substats: [
    { key: 'crit_', upgrades: 1 },
    { key: 'hp', upgrades: 1 },
    { key: 'def', upgrades: 1 },
    { key: 'pen', upgrades: 1 },
  ],
  level: 0,
  location: '',
  lock: false,
  trash: false,
  ...change,
})
const critRolls = ({ substats }: Pick<ICachedDisc, 'substats'>) =>
  substats.find(({ key }) => key === 'crit_')?.upgrades ?? 0

test('a finished disc has one exact value', () => {
  expect(scoreRolls(disc({ level: 15 }), 0, critRolls, 0)).toEqual({
    kind: 'exact',
    value: 1,
  })
})

test('with one roll left, each of the four substats gets it a quarter of the time', () => {
  // 2 crit rolls in one case of four, otherwise 1.
  expect(scoreRolls(disc({ level: 12 }), 1, critRolls, 1)).toEqual({
    kind: 'rolled',
    chance: 0.25,
    average: 1.25,
    worst: 1,
    best: 2,
  })
})

describe('with all five rolls of an S-rank disc left', () => {
  test('it matches a hand calculation', () => {
    // At least one of five rolls hits: 1 - (3/4)^5 = 781/1024. On average 5/4 do.
    const result = scoreRolls(disc(), 5, critRolls, 1)
    expect(result).toMatchObject({ kind: 'rolled', worst: 1, best: 6 })
    if (result.kind !== 'rolled') throw new Error('Expected rolls')
    expect(result.chance).toBeCloseTo(781 / 1024, 12)
    expect(result.average).toBeCloseTo(1 + 5 / 4, 12)
  })

  test('it scores each of the 56 different results once, and their probabilities add up to 1', () => {
    const seen = new Set<string>()
    let calls = 0
    const result = scoreRolls(
      disc(),
      5,
      ({ substats }) => {
        calls++
        seen.add(substats.map(({ upgrades }) => upgrades).join())
        return 1
      },
      0
    )
    expect(calls).toBe(56)
    expect(seen.size).toBe(56)
    if (result.kind !== 'rolled') throw new Error('Expected rolls')
    // The average of a constant is the sum of the probabilities.
    expect(result.average).toBeCloseTo(1, 12)
    expect(result.chance).toBe(1)
  })
})

test('it keeps the rolls that a disc already has', () => {
  const half = disc({
    level: 9,
    substats: [
      { key: 'crit_', upgrades: 3 },
      { key: 'hp', upgrades: 2 },
      { key: 'def', upgrades: 1 },
      { key: 'pen', upgrades: 1 },
    ],
  })
  expect(scoreRolls(half, 2, critRolls, 3)).toEqual({
    kind: 'rolled',
    chance: 7 / 16,
    average: 3.5,
    worst: 3,
    best: 5,
  })
})

test('every result has the main stat of the maximum level', () => {
  const levels = new Set<number>()
  const score = ({ level }: Pick<ICachedDisc, 'level'>) => {
    levels.add(level)
    return level
  }
  scoreRolls(disc(), 5, score, 0)
  scoreRolls(disc({ substats: [] }), 5, score, 0)
  expect(scoreRolls(disc({ level: 14 }), 0, score, 0)).toEqual({
    kind: 'exact',
    value: 15,
  })
  expect([...levels]).toEqual([15])
})

test('equal values that differ by rounding are no improvement', () => {
  expect(scoreRolls(disc(), 5, () => 0.1 + 0.2, 0.3)).toMatchObject({
    chance: 0,
  })
})

describe('a disc with three substats', () => {
  const three = disc({
    substats: [
      { key: 'hp', upgrades: 1 },
      { key: 'def', upgrades: 1 },
      { key: 'pen', upgrades: 1 },
    ],
  })
  test('has only a worst and a best case', () => {
    // One roll adds the substat, and four can raise it.
    expect(scoreRolls(three, 5, critRolls, 0)).toEqual({
      kind: 'unknown',
      worst: 0,
      best: 5,
    })
  })
  test('never gains a second copy of a substat or its own main stat', () => {
    const gained = new Set<string>()
    scoreRolls(
      three,
      5,
      ({ substats }) => {
        expect(substats).toHaveLength(4)
        gained.add(substats[3].key)
        return 0
      },
      0
    )
    expect([...gained].sort()).toEqual(
      ['anomProf', 'atk', 'crit_', 'crit_dmg_', 'def_', 'hp_'].sort()
    )
  })
})

test('a B-rank disc with one substat gains three more and raises none', () => {
  const totals = new Set<number>()
  const result = scoreRolls(
    disc({ rarity: 'B', substats: [{ key: 'hp', upgrades: 1 }] }),
    3,
    ({ substats, level }) => {
      expect(level).toBe(9)
      totals.add(substats.reduce((sum, { upgrades }) => sum + upgrades, 0))
      return critRolls({ substats })
    },
    0
  )
  expect(result).toEqual({ kind: 'unknown', worst: 0, best: 1 })
  expect([...totals]).toEqual([4])
})

test.each<[DiscRarityKey, number, number]>([
  // One roll every 3 levels, up to Lv. 15, 12 and 9: EquipmentRarityTemplateTb.json
  ['S', 0, 5],
  ['S', 2, 5],
  ['S', 3, 4],
  ['S', 14, 1],
  ['S', 15, 0],
  ['A', 0, 4],
  ['A', 12, 0],
  ['B', 0, 3],
  ['B', 9, 0],
])('an %s-rank disc at Lv. %i has %i rolls left', (rarity, level, rolls) => {
  expect(remainingRolls({ rarity, level })).toBe(rolls)
})
