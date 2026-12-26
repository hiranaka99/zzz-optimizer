import { expect, it } from 'vitest'
import {
  label,
  renderSheet,
  rowTexts,
  Sheet,
  setupSheets,
} from './sheetTestUtils'

setupSheets('StarlightBilly')

const setting = label(
  'Brilliant Starlight stacks consumed by the Ultimate or Basic Attack: Full-Throttle Starlight'
)
const sheerDmg = 'Full-Throttle Starlight and Ultimate Sheer DMG increase'
const extraDmg =
  'Full-Throttle Starlight and Ultimate final hit • Extra Physical DMG from Sheer Force'

// ZZZ 3.4 text, HakushinData c89ce79, character/1531.json#L1690
it('shows the Mindscape 6 Sheer DMG, and the extra DMG of the stacks used', () => {
  const view = renderSheet('StarlightBilly', { mindscape: 6 })
  expect(view.getByText(setting)).toBeTruthy()
  expect(rowTexts(view, sheerDmg)).toEqual([expect.stringMatching(/18(\.0)?%/)])
  expect(rowTexts(view, extraDmg)).toEqual([])
  for (const [brilliantStarlight, value] of [
    [1, /^100(\.0)?%/],
    [2, /^200(\.0)?%/],
  ] as const) {
    view.rerender(
      <Sheet
        agent="StarlightBilly"
        setup={{ mindscape: 6, conds: { brilliantStarlight } }}
      />
    )
    expect(rowTexts(view, extraDmg)).toEqual([expect.stringMatching(value)])
  }
})

it('hides the Mindscape 6 effects below Mindscape 6, even with a saved setting', () => {
  const view = renderSheet('StarlightBilly', {
    mindscape: 5,
    conds: { brilliantStarlight: 2 },
  })
  expect(view.queryByText(setting)).toBeNull()
  expect(rowTexts(view, sheerDmg)).toEqual([])
  expect(rowTexts(view, extraDmg)).toEqual([])
})
