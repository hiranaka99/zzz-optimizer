import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import {
  label,
  nangongYuSheet,
  setupNangongYuSheet,
} from './nangongYuTestFixture'

setupNangongYuSheet()

const vibratoSetting =
  'Vibrato stacks on the enemy when the Abloom triggers (needs at least 1)'
const modifiedSetting =
  'Vibrato: Modified stacks on the enemy when the Abloom triggers (needs at least 1)'
const vibrato = 'Vibrato Abloom DMG Multiplier'
const vibratoHit = 'Nangong Yu: Vibrato Abloom DMG'
const modified = 'Vibrato: Modified Abloom DMG Multiplier'
const modifiedHit = 'Nangong Yu: Vibrato: Modified Abloom DMG'

/** The text of each row titled `title`: M2 repeats Vibrato's */
const rows = (view: ReturnType<typeof render>, title: string) =>
  view
    .queryAllByText(title)
    .map((el) => el.closest('li')!.textContent!.replace(title, ''))

// ZZZ 3.4: 450% and 500%, times (1 + 25% per stack), or 35% per Vibrato stack
// at M2. Sources: NangongYu.abloom.test.ts
it('shows Vibrato’s multiplier and hit only with stacks', () => {
  const view = render(nangongYuSheet())
  expect(view.getAllByText(label(vibratoSetting)).length).toBeGreaterThan(0)
  expect(rows(view, vibrato)).toEqual([])
  expect(rows(view, vibratoHit)).toEqual([])

  view.rerender(nangongYuSheet({ conds: { vibratoStacks: 4 } }))
  for (const row of rows(view, vibrato)) expect(row).toMatch(/^900(\.0)?%$/)
  expect(rows(view, vibrato).length).toBeGreaterThan(0)
  expect(rows(view, vibratoHit)).toEqual([expect.stringMatching(/^[\d,.]+$/)])

  view.rerender(nangongYuSheet({ mindscape: 2, conds: { vibratoStacks: 4 } }))
  // Under the Core Passive and M2, which raises it
  expect(rows(view, vibrato)).toHaveLength(2)
  for (const row of rows(view, vibrato)) expect(row).toMatch(/^1,?080(\.0)?%$/)
})

it('shows Vibrato: Modified’s multiplier and hit only at M6 with stacks', () => {
  const conds = { vibratoModifiedStacks: 1 }
  const view = render(nangongYuSheet({ mindscape: 6 }))
  expect(view.getByText(label(modifiedSetting))).toBeTruthy()
  expect(rows(view, modified)).toEqual([])
  expect(rows(view, modifiedHit)).toEqual([])

  view.rerender(nangongYuSheet({ mindscape: 6, conds }))
  expect(rows(view, modified)).toEqual([expect.stringMatching(/^625(\.0)?%$/)])
  expect(rows(view, modifiedHit)).toEqual([expect.stringMatching(/^[\d,.]+$/)])

  view.rerender(nangongYuSheet({ mindscape: 5, conds }))
  expect(rows(view, modified)).toEqual([])
  expect(rows(view, modifiedHit)).toEqual([])
})
