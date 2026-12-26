import { expect, it } from 'vitest'
import { renderSheet, rows, section, setupSheets } from './sheetTestUtils'

const key = 'Lighter'
setupSheets(key)

const core = 'Core Passive: Accelerant'
const m1 = 'The Champion'
const m2 = 'Red Scarf'

/** The sections with each setting, and the section and percentage of each row */
function shown(mindscape: number, conds: Record<string, number>) {
  const view = renderSheet(key, { mindscape, conds })
  const settingSections = (text: string) =>
    view.getAllByText(text).map((el) => section(view, el))
  const result = {
    moraleBurstHit: settingSections(
      'In the Morale Burst state, when startup light punches or jab combos hit enemies'
    ),
    collapse: settingSections('Enemy has Collapse effect'),
    ice: rows(view, 'Ice RES Reduction'),
    fire: rows(view, 'Fire RES Reduction'),
    stun: rows(view, 'Stun DMG Multiplier'),
  }
  view.unmount()
  return result
}

// Mindscape 1 adds 10% to the Core Passive's 15%, and Mindscape 2 adds 25% Stun
// DMG Multiplier with Collapse (HakushinData c89ce79, character/1161.json:2040,
// 2060 and 2066). Mindscape 1 raises the Core Passive debuff, not Collapse:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LighterAbility/Lighter_Talent_01.json#L7-L37
it('ties the Mindscape 1 RES reduction to Morale Burst hits, and the Mindscape 2 Stun DMG Multiplier to Collapse', () => {
  const settings = { moraleBurstHit: [core, m1], collapse: [m2] }
  const resRed = [
    { section: core, value: 15 },
    { section: m1, value: 10 },
  ]
  const stun = [{ section: m2, value: 25 }]
  expect(shown(2, { morale_burst_hit: 1 })).toEqual({
    ...settings,
    ice: resRed,
    fire: resRed,
    stun: [],
  })
  expect(shown(2, { collapse: 1 })).toEqual({
    ...settings,
    ice: [],
    fire: [],
    stun,
  })
})

it('notes under Mindscape 1 that its RES reduction does not need Collapse', () => {
  const view = renderSheet(key, { mindscape: 1 })
  const note = view.getByText(
    "This RES reduction adds to the Core Passive's, which Morale Burst hits apply. It doesn't need Collapse."
  )
  expect(section(view, note)).toBe(m1)
})
