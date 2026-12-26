import { describe, expect, it } from 'vitest'
import { dimLabel } from './dimLabels'

describe('dimLabel', () => {
  it('maps formula and stat dims', () => {
    expect(dimLabel('standardDmg')).toBe('DMG')
    expect(dimLabel('sheerDmg')).toBe('DMG')
    expect(dimLabel('derivedDmg')).toBe('DMG')
    expect(dimLabel('dazeBuildup')).toBe('Daze')
    expect(dimLabel('anomBuildup')).toBe('Anom')
    expect(dimLabel('final')).toBe('Final')
    expect(dimLabel('initial')).toBe('Initial')
  })
})
