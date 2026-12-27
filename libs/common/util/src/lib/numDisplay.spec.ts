import { statValueString } from './numDisplay'

it('rounds flat stats and keeps one decimal on equipment percentages', () => {
  expect(statValueString(12.75, 'flat')).toBe('13')
  expect(statValueString(0.1256, 'ratio_')).toBe('12.6%')
  expect(statValueString(0.25, 'ratio_')).toBe('25.0%')
})
