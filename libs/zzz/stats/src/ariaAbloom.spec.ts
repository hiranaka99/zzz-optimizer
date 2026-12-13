import { expect, it } from 'vitest'
import { mappedStats } from './mappedStats'

// ZZZ 3.4 char_Aria_gen.json:192–216. Each per-point override
// equals the displayed percentage divided by the displayed Mastery step.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L15926-L16048
it('maps all six Perfect Pitch Abloom ratios at every Core rank', () => {
  const { core } = mappedStats.char.Aria
  expect(core.abloom).toEqual({
    ether: [0.138, 0.16, 0.183, 0.206, 0.229, 0.252, 0.275],
    electric: [0.072, 0.083, 0.095, 0.107, 0.119, 0.131, 0.143],
    fire: [0.179, 0.208, 0.238, 0.268, 0.298, 0.327, 0.357],
    physical: [0.0125, 0.0146, 0.0167, 0.0188, 0.0208, 0.0229, 0.025],
    ice: [0.018, 0.021, 0.024, 0.027, 0.03, 0.033, 0.036],
    wind: [0.007, 0.008, 0.009, 0.011, 0.012, 0.013, 0.014],
  })
  expect(core.masteryDivisor).toEqual([10, 10, 10, 10, 10, 10, 10])
  expect(core.stunnedAbloomBonus).toEqual([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5])
})
