import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { formulaCatalog, validateFormulaRef } from '../..'
import { own, ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Remielle' as const
const generic = 'anomalyBuildupInst'

function listed(calc: ReturnType<typeof squad>['calc'], member: CharacterKey) {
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
      expect(
        listed(calc, mate).find(({ name }) => name === generic)?.value
      ).toBeGreaterThan(0)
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

// Calculated before the generic Anomaly Buildup target was removed
it("keeps Remielle's DMG, Daze and Luminize values", () => {
  const { formula } = squad([
    { key, mindscape: 6, conds: { prismatic: 1, phaseFlow: 1 } },
    { key: 'Jane', mindscape: 6 },
  ])
  expect(formula(key, 'standardDmgInst')).toBeCloseTo(789.479237, 5)
  expect(formula(key, 'dazeInst')).toBeCloseTo(92.96, 5)
  expect(formula(key, 'SpecialAttackSliverOfLight_0:standardDmg')).toBeCloseTo(
    601.583178,
    5
  )
  expect(formula(key, 'assist_luminize_dmg')).toBeCloseTo(39500.379235, 5)
  expect(formula(key, 'assist_fullStoreLuminize_dmg')).toBeCloseTo(
    39500.379235,
    5
  )
})

// Lv. 60 Core 6 Anomaly Mastery, 3.4 stats/Data/Characters/<Agent>.json.
// Hits of Velina and Yuzuha can become Lumiflux, but their attribute doesn't.
it.each([
  ['Jane', 148],
  ['Anby', 94],
  ['Velina', 112],
  ['Yuzuha', 124],
] as const)('keeps the generic target of %s', (agent, anomMas) => {
  const value = (stats: Parameters<typeof squad>[0][number]['stats']) =>
    listed(squad([{ key: agent, stats }]).calc, agent).find(
      ({ name }) => name === generic
    )?.value
  expect(value([])).toBeCloseTo(anomMas / 100, 8)
  expect(
    value([
      ownBuff.combat.anomMas.add(50),
      ownBuff.combat.anomBuildup_.add(0.25),
    ])
  ).toBeCloseTo(((anomMas + 50) / 100) * 1.25, 8)
})
