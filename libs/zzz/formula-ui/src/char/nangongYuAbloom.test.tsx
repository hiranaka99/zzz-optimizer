import { expect, it } from 'vitest'
import { mindscapes } from '../../../dm-localization/assets/locales/en/char_NangongYu_gen.json'
import {
  label,
  renderSheet,
  rowTexts,
  Sheet,
  section,
  setupSheets,
} from './sheetTestUtils'

setupSheets('NangongYu')

const vibratoSetting =
  'Vibrato stacks on the enemy when the Abloom triggers (needs at least 1)'
const modifiedSetting =
  'Vibrato: Modified stacks on the enemy when the Abloom triggers (needs at least 1)'
const vibrato = 'Vibrato Abloom DMG Multiplier'
const vibratoHit = 'Nangong Yu: Vibrato Abloom DMG'
const modified = 'Vibrato: Modified Abloom DMG Multiplier'
const modifiedHit = 'Nangong Yu: Vibrato: Modified Abloom DMG'

// ZZZ 3.4: 450% and 500%, times (1 + 25% per stack), or 35% per Vibrato stack
// at M2. Sources: NangongYu.abloom.test.ts
it('shows Vibrato’s multiplier and hit only with stacks', () => {
  const view = renderSheet('NangongYu')
  expect(view.getAllByText(label(vibratoSetting)).length).toBeGreaterThan(0)
  expect(rowTexts(view, vibrato)).toEqual([])
  expect(rowTexts(view, vibratoHit)).toEqual([])

  view.rerender(
    <Sheet agent="NangongYu" setup={{ conds: { vibratoStacks: 4 } }} />
  )
  for (const row of rowTexts(view, vibrato)) expect(row).toMatch(/^900(\.0)?%$/)
  expect(rowTexts(view, vibrato).length).toBeGreaterThan(0)
  expect(rowTexts(view, vibratoHit)).toEqual([
    expect.stringMatching(/^[\d,.]+$/),
  ])

  view.rerender(
    <Sheet
      agent="NangongYu"
      setup={{ mindscape: 2, conds: { vibratoStacks: 4 } }}
    />
  )
  // Under the Core Passive and M2, which raises it
  expect(rowTexts(view, vibrato)).toHaveLength(2)
  for (const row of rowTexts(view, vibrato))
    expect(row).toMatch(/^1,?080(\.0)?%$/)
})

it('shows Vibrato: Modified’s multiplier and hit only at M6 with stacks', () => {
  const conds = { vibratoModifiedStacks: 1 }
  const view = renderSheet('NangongYu', { mindscape: 6 })
  expect(section(view, view.getByText(label(modifiedSetting)))).toBe(
    mindscapes[6].name
  )
  expect(rowTexts(view, modified)).toEqual([])
  expect(rowTexts(view, modifiedHit)).toEqual([])

  view.rerender(<Sheet agent="NangongYu" setup={{ mindscape: 6, conds }} />)
  for (const title of [modified, modifiedHit])
    expect(section(view, view.getByText(title))).toBe(mindscapes[6].name)
  expect(rowTexts(view, modified)).toEqual([
    expect.stringMatching(/^625(\.0)?%$/),
  ])
  expect(rowTexts(view, modifiedHit)).toEqual([
    expect.stringMatching(/^[\d,.]+$/),
  ])
})
