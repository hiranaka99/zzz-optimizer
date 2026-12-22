import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { fireEvent, render } from '@testing-library/react'
import { beforeAll, expect, it, vi } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Koleda_gen.json'
import english from '../../../localization/assets/locales/en/char_Koleda.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows, section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key: CharacterKey = 'Koleda'
setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Koleda_gen', generated)
  i18n.addResourceBundle('en', 'char_Koleda', english)
})

const boilingFurnace = 'EX Special Attack: Boiling Furnace'
const m1 = 'Beat of the Hammer'
const toggle = 'Special or EX Special used quickly'

/** Koleda's sheet at level 60 and Core F */
function koledaSheet({
  potential = 1,
  mindscape = 0,
  quick_use = 0,
  update = vi.fn(),
}) {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core: 6,
        mindscape,
        potential,
      })
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    conditionalEntries(key, key, null)('quick_use', quick_use),
  ])
  return render(
    <VelinaSheet main={key} calc={calc} update={update}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}

// The sheet hides the Mindscape 1 section, and its settings, at Mindscape 0
it.each([
  { mindscape: 0, sections: [boilingFurnace] },
  { mindscape: 1, sections: [boilingFurnace, m1] },
])(
  'offers the quick-use setting under the EX Special Attack at Mindscape $mindscape',
  ({ mindscape, sections }) => {
    const update = vi.fn()
    const view = koledaSheet({ mindscape, update })
    const settings = view.getAllByText(toggle)
    expect(settings.map((el) => section(view, el))).toEqual(sections)
    fireEvent.click(settings[0])
    expect(update).toHaveBeenCalledWith(key, 'quick_use', key, null, 1)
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
