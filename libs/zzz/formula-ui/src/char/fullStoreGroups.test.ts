import { describe, expect, it } from 'vitest'
import { fullStoreGroups } from './fullStoreGroups'

describe('fullStoreGroups', () => {
  it('lists Special Voidflares first, then ordinary ones by attribute', () => {
    expect(fullStoreGroups(2, 'physical', ['electric'])).toEqual([
      { kind: 'special', attribute: 'physical', count: 2 },
      { kind: 'ordinary', attribute: 'electric', count: 1 },
    ])
  })

  it('counts ordinary Voidflares of one attribute together, in slot order', () => {
    expect(fullStoreGroups(0, undefined, ['fire', 'ice', 'fire'])).toEqual([
      { kind: 'ordinary', attribute: 'fire', count: 2 },
      { kind: 'ordinary', attribute: 'ice', count: 1 },
    ])
  })

  it('keeps Special and ordinary Voidflares of one attribute apart', () => {
    expect(fullStoreGroups(1, 'ether', ['ether', 'ether'])).toEqual([
      { kind: 'special', attribute: 'ether', count: 1 },
      { kind: 'ordinary', attribute: 'ether', count: 2 },
    ])
  })

  it('withholds the groups while an attribute is unknown', () => {
    expect(fullStoreGroups(1, undefined, ['fire'])).toBeUndefined()
    expect(fullStoreGroups(0, undefined, ['fire', undefined])).toBeUndefined()
  })

  it('is empty for an empty store', () => {
    expect(fullStoreGroups(0, undefined, [])).toEqual([])
  })
})
