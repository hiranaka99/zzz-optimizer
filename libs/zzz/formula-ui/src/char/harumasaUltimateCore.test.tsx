import { expect, it } from 'vitest'
import { rows, section } from './cissiaTestFixture'
import { harumasaSheet, setupHarumasaSheet } from './harumasaTestFixture'

const core = 'Core Passive: Day Break'
const slashTitle = (stat: string) =>
  `Dash Attack: Hiten no Tsuru - Slash ${stat} (also Chasing Thunder from Potential Lv. 1)`
setupHarumasaSheet()

// HakushinData c89ce79, character/1201.json:1933 (base kit) and 2010 (enhanced)
it.each([
  { potential: 0, stacks: 6, crit_: [], crit_dmg_: [] },
  { potential: 1, stacks: 0, crit_: [25], crit_dmg_: [] },
  { potential: 1, stacks: 6, crit_: [25], crit_dmg_: [72] },
  { potential: 6, stacks: 1, crit_: [25], crit_dmg_: [12] },
])(
  'shows the Ultimate Core CRIT rows from Potential Lv. 1 (Lv. $potential, $stacks Gleaming Edge)',
  ({ potential, stacks, crit_, crit_dmg_ }) => {
    const view = harumasaSheet(potential, { gleaming_edge: stacks })
    const inCore = (values: number[]) =>
      values.map((value) => ({ section: core, value }))
    expect(rows(view, 'Ultimate CRIT Rate')).toEqual(inCore(crit_))
    expect(rows(view, 'Ultimate CRIT DMG')).toEqual(inCore(crit_dmg_))
    // Slash has both buffs in the base kit too
    expect(rows(view, slashTitle('CRIT Rate'))).toEqual(inCore([25]))
    expect(rows(view, slashTitle('CRIT DMG'))).toEqual(
      inCore(stacks ? [12 * stacks] : [])
    )
  }
)

it('names every attack that Gleaming Edge buffs, and when', () => {
  const view = harumasaSheet(0)
  const label = view.getByText(
    'Gleaming Edge stacks, which raise the CRIT DMG of Dash Attack: Hiten no Tsuru - Slash and, from Potential Lv. 1, Chasing Thunder and Ultimate'
  )
  expect(section(view, label)).toBe(core)
})
