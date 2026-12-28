import { expect, it, vi } from 'vitest'
import { readIdMap } from './util'

vi.mock('node:fs', () => ({
  readFileSync: () =>
    JSON.stringify({
      10: { EN: 'First Pick' },
      20: { EN: 'Preview' },
      30: { EN: { name: 'Second Pick' } },
      40: { EN: 'Preview!' },
      50: { EN: 'Placeholder' },
    }),
}))

const load = (keys: string[]) =>
  readIdMap('index.json', keys, (key) => key === 'Placeholder')

it('keeps supported names in source ID order even when other names collide', () => {
  const { all, supported } = load(['SecondPick', 'FirstPick'])
  expect(all).toEqual({
    10: 'FirstPick',
    20: 'Preview',
    30: 'SecondPick',
    40: 'Preview',
  })
  expect([...supported]).toEqual([
    ['10', 'FirstPick'],
    ['30', 'SecondPick'],
  ])
})

it('rejects missing and ambiguous IDs for supported keys', () => {
  expect(() => load(['Missing'])).toThrow('missing IDs for Missing')
  expect(() => load(['Preview'])).toThrow('multiple IDs for Preview')
})
