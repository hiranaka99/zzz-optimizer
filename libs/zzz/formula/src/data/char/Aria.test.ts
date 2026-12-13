import { conditionalEntries, own, ownBuff } from '../util'
import { squad } from './testSquad'

// 3.4 tooltips_gen.json:87–93,136–137 and char_Remielle_gen.json:266–278.
// Lumiflux leaves Aria as the sole source. Remielle's Core F gives 170 AP
// (stats/Data/Characters/Remielle.json:7–34), hence 3.4% with two Anomaly agents.
it('keeps Aria’s Corruption with Remielle and applies Refringe once', () => {
  const hit = (refringed: number) =>
    squad([{ key: 'Aria' }, { key: 'Remielle', conds: { refringed } }]).formula(
      'Aria',
      'perfectPitchAbloomDmg'
    )
  const plain = hit(0)
  expect(plain).toBeGreaterThan(0)
  expect(hit(1)).toBeCloseTo(plain * 1.034, 6)
})

it('withholds only Perfect Pitch Abloom when another agent can supply an Anomaly', () => {
  const { calc } = squad([
    { key: 'Aria' },
    { key: 'Vivian', conds: { abloom: 1 } },
  ])
  for (const key of ['Aria', 'Vivian'] as const) {
    const view = calc.withTag({ src: key, dst: key })
    const targets = view.listFormulas(own.listing.formulas)
    const names = targets.map(({ tag }) => tag.name)
    expect(names).not.toContain('perfectPitchAbloomDmg')
    expect(names).toContain('abloomDmgInst')
    if (key === 'Aria') expect(names).toContain('BasicAttackPerfectPitch_2')
  }
})

// 3.4 char_Aria_gen.json:192–216 and Aria.json:7–34,228–237.
// Core 0: 115 Mastery × 1.38% per point. Core F: 151 (+3) × 2.75%.
// Stun adds 50% to the share before the fixture's separate 150% Stun DMG.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_UniqueSkill.json#L123-L135
// Ether_System (Corruption) deals 62.5% per tick:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/BuffTemplateTb.json#L40-L334
it.each([
  [0, 0, 0, 0, 1.587, 1.61, 0],
  [6, 0, 0, 0, 4.1525, 2.06, 75],
  [6, 3, 0, 0, 4.235, 2.06, 75],
  [6, 3, 25, 0, 4.235, 2.06, 75],
  [6, 3, 25, 1, 6.3525, 2.06, 75],
])(
  'scores one Perfect Pitch Abloom at Core %i, +%i initial, +%i combat Mastery, Stun %i',
  (core, initial, combat, stun, share, ap, coreAtk) => {
    const { calc } = squad(
      [
        {
          key: 'Aria',
          core,
          stats: [
            ownBuff.initial.anomMas.add(initial),
            ownBuff.combat.anomMas.add(combat),
          ],
        },
      ],
      [conditionalEntries('enemy', 'Aria', null)('isStunned', stun)]
    )
    const view = calc.withTag({ src: 'Aria', dst: 'Aria' })
    const targets = view.listFormulas(own.listing.formulas)
    const hits = targets.filter(
      ({ tag }) => tag.name === 'perfectPitchAbloomDmg'
    )
    expect(hits).toHaveLength(1)
    const buff = view
      .listFormulas(own.listing.buffs)
      .find(({ tag }) => tag.name === 'perfectPitchAbloomShare')!
    expect(view.compute(buff).val).toBeCloseTo(share, 8)
    const atk = 124 + 59 * 7.4992 + 222 + coreAtk
    const corruption = atk * 0.625 * ap * 2 * (794 / (794 + 953))
    expect(view.compute(hits[0]).val).toBeCloseTo(
      corruption * share * (stun ? 1.5 : 1),
      6
    )
  }
)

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
