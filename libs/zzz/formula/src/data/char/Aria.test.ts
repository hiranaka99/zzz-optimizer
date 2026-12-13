import { squad } from './testSquad'

// ZZZ 3.4, stats/Data/Characters/Aria.json (stats, coreStats) and
// dm-localization/assets/locales/en/char_Aria_gen.json:192–216.
// AS_ElementMysteryDeltaFinal, Aria_UniqueSkill overrides 15011101–15011107:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L15926-L16048
it.each([
  [0, 45, 115],
  [1, 52, 127],
  [2, 60, 127],
  [3, 67, 139],
  [4, 75, 139],
  [5, 82, 151],
  [6, 90, 151],
])('adds Innate Stage Presence once at Core %i', (core, bonus, mastery) => {
  const aria = squad([{ key: 'Aria', core }])
  expect(aria.initial('Aria', 'anomMas')).toBe(mastery)
  expect(aria.initial('Aria', 'anomProf')).toBe(116)
  expect(aria.final('Aria', 'anomProf')).toBe(116 + bonus)
})

// 3.4 char_Aria_gen.json:243–260, M3 and M5 each grant two skill levels.
it('ignores retired controls and preserves Perfect Pitch damage and Daze', () => {
  const attack = (mindscape: number, basic: number, conds = {}) =>
    squad([
      { key: 'Aria', mindscape, skills: { basic }, conds },
      { key: 'Anby' },
    ])
  const plain = attack(0, 1)
  const saved = attack(0, 1, { listConditional: 2, numConditional: 1 })
  expect(saved.formula('Anby', 'standardDmgInst')).toBe(
    plain.formula('Anby', 'standardDmgInst')
  )
  for (const hit of [
    'BasicAttackPerfectPitch_2:standardDmg',
    'BasicAttackPerfectPitch_2:dazeBuildup',
  ]) {
    const base = plain.formula('Aria', hit)
    expect(base).toBeGreaterThan(0)
    expect(saved.formula('Aria', hit)).toBe(base)
    const m3 = attack(3, 1).formula('Aria', hit)
    expect(m3).toBeGreaterThan(attack(2, 1).formula('Aria', hit))
    expect(m3).toBe(attack(2, 3).formula('Aria', hit))
    expect(attack(5, 1).formula('Aria', hit)).toBe(
      attack(2, 5).formula('Aria', hit)
    )
  }
})
