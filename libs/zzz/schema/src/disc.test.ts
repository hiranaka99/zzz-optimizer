import { discValidationSchema } from './disc'

// Starting rolls by rarity, including the one-substat B-rank disc in #798.
// https://www.prydwen.gg/zenless/guides/disk-drives-about
it.each([
  ['B', 0, 0, false],
  ['B', 0, 1, true],
  ['B', 0, 2, true],
  ['B', 0, 3, false],
  ['B', 3, 1, false],
  ['A', 0, 1, false],
  ['A', 0, 2, true],
  ['S', 0, 2, false],
  ['S', 0, 3, true],
] as const)(
  '%s-rank at Lv. %i with %i substats passes validation: %s',
  (rarity, level, count, valid) => {
    const substats = ['def', 'pen', 'hp']
      .slice(0, count)
      .map((key) => ({ key, upgrades: 1 }))
    expect(
      discValidationSchema.safeParse({
        mainStatKey: 'atk_',
        rarity,
        level,
        substats,
      }).success
    ).toBe(valid)
  }
)
