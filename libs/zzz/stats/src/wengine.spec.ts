import { expect, it } from 'vitest'
import { getWengineStats } from './wengine'

// ZZZ 3.4 in-game W1 card and agent panel comparison:
// https://github.com/hiranaka99/zzz-optimizer/issues/289#issuecomment-7866370158
it('floors max-level Joyau Dore Base ATK and preserves Energy Regen', () => {
  const stats = getWengineStats('JoyauDore', 60, 1, 5)
  expect(stats['atk']).toBe(713)
  expect(stats['enerRegen_']).toBeCloseTo(0.6)
})

// Preserve the existing Base DEF calculation (3.4 HakushinData weapon/12016.json).
it('leaves [Lunar] Semiluna Base DEF fractional', () => {
  expect(getWengineStats('LunarSemiluna', 60, 1, 5)['def']).toBeCloseTo(282.53)
})
