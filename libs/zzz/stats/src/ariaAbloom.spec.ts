import { expect, it } from 'vitest'
import { mappedStats } from './mappedStats'

// ZZZ 3.4 char_Aria_gen.json:192–216. Each per-point Ether override
// equals the displayed percentage divided by the displayed Mastery step.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L15926-L16048
it('maps Perfect Pitch Abloom on Corruption at every Core rank', () => {
  const { core } = mappedStats.char.Aria
  expect(core.etherAbloom).toEqual([
    0.138, 0.16, 0.183, 0.206, 0.229, 0.252, 0.275,
  ])
  expect(core.masteryDivisor).toEqual([10, 10, 10, 10, 10, 10, 10])
  expect(core.stunnedAbloomBonus).toEqual([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5])
})
