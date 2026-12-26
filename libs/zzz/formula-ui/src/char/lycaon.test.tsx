import { expect, it } from 'vitest'
import { renderSheet, rows, setupSheets } from './sheetTestUtils'

const key = 'Lycaon'

setupSheets(key)

/** Lycaon's sheet at level 60 and Core F */
const lycaonSheet = (potential: number, conds: Record<string, number>) =>
  renderSheet(key, { potential, conds })

const core = 'Core Passive: Metallic Paws'

// HakushinData c89ce79, character/1141.json:2049 and :2147
it.each([
  [0, []],
  [1, [{ section: core, value: 30 }]],
])(
  'shows the Core Passive debuff of Potential Lv. %i as a direct DMG Bonus',
  (potential, bonus) => {
    const view = lycaonSheet(potential, { exSpecial_assistFollowUp_hit: 1 })
    for (const attribute of ['Fire', 'Electric', 'Ether', 'Physical', 'Wind']) {
      const label = `${attribute} DMG Bonus, direct hits only`
      expect(rows(view, label), label).toEqual(bonus)
    }
    expect(view.getAllByText(/RES Reduction/)).toHaveLength(1) // Ice
  }
)

const glacialRush =
  'When Lycaon performs a Basic Attack, Dash Attack or Dodge Counter as a non-active Agent while Encircle Prey is active'
const impactLabels = ['Basic Attack', 'Dash Attack', 'Dodge Counter'].map(
  (type) => `${type} Impact%`
)

// HakushinData c89ce79, character/1141.json:2257-2297
it.each([
  [2, 5],
  [3, 7.5],
  [6, 15],
])(
  'shows Glacial Rush with its Impact%% at Potential Lv. %i',
  (potential, value) => {
    const view = lycaonSheet(potential, { glacialRush: 1 })
    expect(view.getAllByRole('button', { name: glacialRush })).toHaveLength(1)
    for (const label of impactLabels)
      expect(rows(view, label), label).toEqual([
        { section: 'Potential Awakening: Glacial Rush', value },
      ])
  }
)

it.each([0, 1])('hides Glacial Rush at Potential Lv. %i', (potential) => {
  const view = lycaonSheet(potential, { glacialRush: 1 })
  expect(view.queryByRole('button', { name: glacialRush })).toBeNull()
  expect(view.queryByRole('heading', { name: 'Potential' })).toBeNull()
})
