import { valueChange } from '@genshin-optimizer/game-opt/sheet-ui'
import { describe, expect, it } from 'vitest'

describe('valueChange', () => {
  it('gives points for a percentage and the relative change for a flat value', () => {
    expect(valueChange(0.29, 0.1, '%')).toBeCloseTo(0.19)
    expect(valueChange(3000, 2000, '')).toBeCloseTo(0.5)
  })

  it('compares a percentage with zero, but not a flat value', () => {
    expect(valueChange(0.3, 0, '%')).toBeCloseTo(0.3)
    expect(valueChange(30, 0, '')).toBeUndefined()
  })

  it('leaves out a change that would read as 0.0', () => {
    expect(valueChange(1000.1, 1000, '')).toBeUndefined()
    expect(valueChange(0.1, undefined, '%')).toBeUndefined()
  })
})
