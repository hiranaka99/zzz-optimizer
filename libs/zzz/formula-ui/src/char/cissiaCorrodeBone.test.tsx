import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import {
  cissiaSheet,
  rows,
  section,
  setupCissiaSheet,
} from './cissiaTestFixture'

// Another Electric Agent, for the higher Daze increase
setupCissiaSheet(['Anby'])
const sheet = (mindscape: number, conds: Record<string, number> = {}) =>
  render(cissiaSheet({ mindscape, conds, teammates: ['Anby'] }))

const core = 'Core Passive: Fatal Concoction'
const m1 = 'Corrode Bone Electric RES ignore'
const m2 = "Basic Attack: Serpent's Kiss DMG Bonus"

// ZZZ 3.4 text, HakushinData c89ce79, character/1521.json:271 and 1572
it("shows Corrode Bone's bonuses in the Core Passive section", () => {
  const view = sheet(0)
  expect(rows(view, 'Corrode Bone extra DMG Multiplier (ATK)')).toEqual([
    { section: core, value: 335 },
  ])
  expect(rows(view, 'Corrode Bone Daze increase from Electric Agents')).toEqual(
    [{ section: core, value: 60 }]
  )
})

it('shows the CRIT Rate stacks at Corrode Bone', () => {
  const view = sheet(0, { corrodeBone: 2 })
  const setting = view.getByText(
    'Corrode Bone triggered in the last 15s (stacks)'
  )
  expect(section(view, setting)).toBe('Corrode Bone')
  expect(rows(view, 'CRIT Rate from Corrode Bone')).toEqual([
    { section: 'Corrode Bone', value: 12 },
  ])
})

// ZZZ 3.4 text, HakushinData c89ce79, character/1521.json:1592-1622
it('shows the Mindscape values and no-Daze notes in their sections', () => {
  const view = sheet(6)
  expect(rows(view, m1)).toEqual([{ section: 'Traveler and Prey', value: 10 }])
  expect(rows(view, m2)).toEqual([
    { section: 'Hunger and Hard Truths', value: 35 },
  ])
  const notes = view.getAllByText(
    /extra Corrode Bone deals the same damage as the one listed under Basic Attack, but no Daze/
  )
  expect(notes.map((note) => section(view, note))).toEqual([
    "A Rogue's Resolve",
    'Home and Sixth Street',
  ])
})

it('shows no Mindscape value below its Mindscape', () => {
  const view = sheet(0)
  for (const title of [m1, m2]) expect(rows(view, title)).toEqual([])
})
