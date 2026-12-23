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

// Mindscape 1 gives quick use 15% more Daze (HakushinData c89ce79,
// character/1101.json). The Teamwork Explosions only happen on quick use, so they
// have it without the setting. The game gives it only to explosions, so there are
// no rows for the whole skills, which would include the Strikes:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/OokumaMariAbility/OokumaMari_Talent_01.json#L12-L56
it.each([
  { mindscape: 0, quick_use: 0, explosion: [], teamwork: [] },
  { mindscape: 0, quick_use: 1, explosion: [], teamwork: [] },
  { mindscape: 1, quick_use: 0, explosion: [], teamwork: [15] },
  { mindscape: 1, quick_use: 1, explosion: [15], teamwork: [15] },
])(
  'shows the 15% Daze of the explosions at Mindscape $mindscape with quick use $quick_use',
  ({ mindscape, quick_use, explosion, teamwork }) => {
    const view = koledaSheet({ mindscape, quick_use })
    const values = (title: string) =>
      rows(view, title)
        .filter((row) => row.section === m1)
        .map(({ value }) => value)
    expect(
      values('Special and EX Special Attack Explosion Daze Increase')
    ).toEqual(explosion)
    expect(
      values('Special and EX Special Attack Explosion (Teamwork) Daze Increase')
    ).toEqual(teamwork)
    const m1Rows = [...view.container.querySelectorAll('li')].filter(
      (row) => section(view, row) === m1
    )
    expect(m1Rows).toHaveLength(explosion.length + teamwork.length)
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
