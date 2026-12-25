import type { Unit } from '@genshin-optimizer/common/util'
import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Gain } from './Gain'

it.each<[value: number, current: number, unit: Unit, text: string]>([
  [110, 100, '', '+10%'],
  [0.074, 0.05, '%', '+48.0%'],
  [99.5, 100, '', '-0.5%'],
  // A small change isn't none, unless it is only a rounding error.
  [100.01, 100, '', '<0.1%'],
  [99.99, 100, '', '>-0.1%'],
  [100 + 1e-12, 100, '', '0%'],
  // From 0 there is no percentage of the current value.
  [0.24, 0, '%', '0% → 24%'],
  [1234.5, 0, '', '0 → 1234.5'],
  [0, 0, '%', '0%'],
])(
  'shows what %d is worth from %d with the unit "%s"',
  (value, current, unit, text) => {
    const { container } = render(
      <Gain value={value} current={current} unit={unit} />
    )
    expect(container.textContent).toBe(text)
  }
)
