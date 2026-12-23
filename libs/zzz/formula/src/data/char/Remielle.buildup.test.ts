import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { type Calculator, formulaCatalog, validateFormulaRef } from '../..'
import { own, ownBuff } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { type SquadMember, squad } from './testSquad'

const key = 'Remielle' as const
const generic = 'anomalyBuildupInst'

function listed(calc: Calculator, member: CharacterKey) {
  const view = calc.withTag({ src: member, dst: member })
  return view.listFormulas(own.listing.formulas).map((entry) => ({
    name: entry.tag.name,
    q: entry.tag.q,
    value: view.compute(entry).val,
  }))
}

// 3.4 ElementIconText_Lumen: Lumiflux DMG doesn't accumulate Anomaly Buildup.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/TextMap/TextMap_ENTemplateTb.json#L123010
describe("Remielle's generic Anomaly Buildup target", () => {
  it.each([
    ['solo', [], 0],
    ['solo during Prismatic', [], 1],
    ['with Jane', ['Jane'], 0],
    ['with Jane during Prismatic', ['Jane'], 1],
  ] as const)('is not listed %s', (_, mates, prismatic) => {
    const { calc } = squad([
      { key, conds: { prismatic } },
      ...mates.map((mate) => ({ key: mate })),
    ])
    const formulas = listed(calc, key)
    expect(formulas.map(({ name }) => name)).not.toContain(generic)

    // Her skill hits keep their rows. Each has 0 AttributeInfliction, e.g.
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1581.json#L316
    const buildup = formulas.filter(({ q }) => q === 'anomBuildup')
    expect(buildup).toHaveLength(20)
    expect(buildup.every(({ value }) => value === 0)).toBe(true)

    for (const mate of mates)
      expect(listedTargetValue(calc, mate, generic)).toBeGreaterThan(0)
  })

  it('leaves the catalog and is dropped from saved data', () => {
    const saved = (sheet: CharacterKey, name: string, dim: string) =>
      validateFormulaRef({ sheet, name, dim })
    expect(formulaCatalog[key]).not.toHaveProperty(generic)
    expect(saved(key, generic, 'anomBuildup')).toBeUndefined()
    expect(saved(key, 'BasicAttackLeap_0', 'anomBuildup')).toBeDefined()
    expect(saved(key, 'dazeInst', 'dazeBuildup')).toBeDefined()
    expect(saved('Jane', generic, 'anomBuildup')).toBeDefined()
  })
})

// Calculated at 37ee54067, before the generic target was removed. Mindscape 1
// with 2 ordinary Voidflares stored, so the full store also holds a Special one.
it.each([
  ['standardDmgInst', 644.472846],
  ['SpecialAttackSliverOfLight_0:standardDmg', 412.032973],
  ['dazeInst', 83],
  ['SpecialAttackSliverOfLight_0:dazeBuildup', 51.626],
  ['assist_luminize_dmg', 13079.162028],
  ['assist_specialLuminize_dmg', 68866.493392],
  ['assist_fullStoreLuminize_dmg', 36034.659825],
] as const)("keeps Remielle's %s value", (name, value) => {
  const { formula } = squad([
    { key, mindscape: 1, conds: { prismatic: 1, storedVoidflares: 2 } },
    { key: 'Jane' },
  ])
  expect(formula(key, name)).toBeCloseTo(value, 5)
})

// Lv. 60 Core 6 Anomaly Mastery, 3.4 stats/Data/Characters/<Agent>.json.
// Hits of Velina and Yuzuha can become Lumiflux, but their attribute doesn't:
// see the sources in velinaCyclone.ts and yuzuhaFlavorMatch.ts.
it.each([
  ['Jane', 148],
  ['Anby', 94],
  ['Velina', 112],
  ['Yuzuha', 124],
] as const)('keeps the generic target of %s', (agent, anomMas) => {
  const value = (stats: SquadMember['stats']) =>
    listedTargetValue(squad([{ key: agent, stats }]).calc, agent, generic)
  expect(value([])).toBeCloseTo(anomMas / 100, 8)
  expect(
    value([
      ownBuff.combat.anomMas.add(50),
      ownBuff.combat.anomBuildup_.add(0.25),
    ])
  ).toBeCloseTo(((anomMas + 50) / 100) * 1.25, 8)
})
