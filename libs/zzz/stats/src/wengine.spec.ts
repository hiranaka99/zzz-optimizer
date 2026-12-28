import { allPhaseKeys, allWengineKeys } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import { getWenginesData } from './executors/gen-stats/src/wengineData'
import { getWengineStats } from './wengine'

// ZZZ 3.4 in-game W1 card and agent panel comparison:
// https://github.com/hiranaka99/zzz-optimizer/issues/289#issuecomment-7866370158
it('floors max-level Joyau Dore Base ATK and preserves Energy Regen', () => {
  const stats = getWengineStats('JoyauDore', 60, 5)
  expect(stats['atk']).toBe(713)
  expect(stats['enerRegen_']).toBeCloseTo(0.6)
})

// Preserve the existing Base DEF calculation (3.4 HakushinData weapon/12016.json).
it('leaves [Lunar] Semiluna Base DEF fractional', () => {
  expect(getWengineStats('LunarSemiluna', 60, 5)['def']).toBeCloseTo(282.53)
})

// Map fields follow the order of numbers in HakushinData weapon/*.json, Talents.
it('maps every W-Engine parameter in source order at every phase', async () => {
  const source = getWenginesData()
  for (const key of allWengineKeys) {
    const { default: map } = await import(
      `./mappedStats/wengine/maps/${key}.ts`
    )
    const fields = Object.values(map)
    const phases = allPhaseKeys.map((phase) =>
      fields.map((field) => (Array.isArray(field) ? field[phase] : field))
    )
    expect(phases, key).toEqual(source[key].phase.map(({ params }) => params))
  }
})
