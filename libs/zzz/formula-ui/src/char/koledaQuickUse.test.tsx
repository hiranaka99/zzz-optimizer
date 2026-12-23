import { fireEvent } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { rows, section } from './cissiaTestFixture'
import { key, koledaSheet, setupKoledaSheet } from './koledaTestFixture'

setupKoledaSheet()

const boilingFurnace = 'EX Special Attack: Boiling Furnace'
const m1 = 'Beat of the Hammer'
const toggle = 'Special or EX Special used quickly'

// The sheet hides the Mindscape 1 section, and its settings, at Mindscape 0
it.each([
  { mindscape: 0, sections: [boilingFurnace] },
  { mindscape: 1, sections: [boilingFurnace, m1] },
])(
  'offers the quick-use setting under the EX Special Attack at Mindscape $mindscape',
  ({ mindscape, sections }) => {
    const update = vi.fn()
    const view = koledaSheet({ potential: 1, mindscape, update })
    const settings = view.getAllByText(toggle)
    expect(settings.map((el) => section(view, el))).toEqual(sections)
    fireEvent.click(settings[0])
    expect(update).toHaveBeenCalledWith(key, 'quick_use', key, null, 1)
  }
)

// Mindscape 1 gives quick use 15% more Daze. The setting covers both skills, and
// the Teamwork Explosions have it without the setting
// (HakushinData c89ce79, character/1101.json)
it.each([
  { mindscape: 0, quick_use: 0, bySetting: [], teamwork: [] },
  { mindscape: 1, quick_use: 0, bySetting: [], teamwork: [15] },
  { mindscape: 1, quick_use: 1, bySetting: [15], teamwork: [] },
])(
  'shows the 15% Daze once at Mindscape $mindscape with quick use $quick_use',
  ({ mindscape, quick_use, bySetting, teamwork }) => {
    const view = koledaSheet({ mindscape, quick_use })
    const values = (title: string) =>
      rows(view, title)
        .filter((row) => row.section === m1)
        .map(({ value }) => value)
    expect(values('EX Special Daze Increase')).toEqual(bySetting)
    expect(
      values('Special and EX Special Attack Explosion (Teamwork) Daze Increase')
    ).toEqual(teamwork)
  }
)

// At Potential Lv. 1+, quick use gives the Explosion 10% more Daze. The
// Teamwork Explosion always has it, since it only happens on quick use
// (HakushinData c89ce79, character/1101.json)
it('shows the 10% Daze of each Explosion when it applies', () => {
  const shown = (potential: number, quick_use: number) => {
    const view = koledaSheet({ potential, quick_use })
    const result = {
      explosion: rows(view, 'Explosion Daze Increase'),
      teamwork: rows(view, 'Explosion (Teamwork) Daze Increase'),
    }
    view.unmount()
    return result
  }
  const row = [{ section: boilingFurnace, value: 10 }]
  expect(shown(0, 1)).toEqual({ explosion: [], teamwork: [] })
  expect(shown(1, 0)).toEqual({ explosion: [], teamwork: row })
  expect(shown(1, 1)).toEqual({ explosion: row, teamwork: row })
})
