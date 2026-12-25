import { expect, it } from 'vitest'
import { largestHit, shareTexts } from './hitShares'

it.each<[string, number[], (string | undefined)[]]>([
  ['one decimal for all', [50, 30, 20], ['50.0%', '30.0%', '20.0%']],
  ['the same text for equal hits', [7, 7, 7], ['33.3%', '33.3%', '33.3%']],
  ['no zero for a small hit', [99960, 39, 1], ['>99.9%', '<0.1%', '<0.1%']],
  ['a hit that adds nothing', [0, 25, 75], ['0%', '25.0%', '75.0%']],
  ['100% only for the whole total', [0, 8], ['0%', '100%']],
  ['no share of a zero total', [0, 0], [undefined, undefined]],
  [
    'no share of a total without a value',
    [Number.POSITIVE_INFINITY, 1],
    [undefined, undefined],
  ],
  ['no share with a hit below zero', [-20, 100], [undefined, undefined]],
  ['no share with a broken hit', [Number.NaN, 1], [undefined, undefined]],
])('shows %s', (_, values, texts) => {
  expect(shareTexts(values)).toEqual(texts)
})

it('finds the first of the hits that add the most, among those that count', () => {
  expect(largestHit([1, 5, 5])).toBe(1)
  expect(largestHit([0, 0])).toBe(0)
  expect(largestHit([9, 2, 3], (i) => i > 0)).toBe(2)
  expect(largestHit([9], () => false)).toBe(-1)
})
