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
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Harumasa_gen.json'
import english from '../../../localization/assets/locales/en/char_Harumasa.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows, section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key: CharacterKey = 'Harumasa'
const core = 'Core Passive: Day Break'
setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Harumasa_gen', generated)
  i18n.addResourceBundle('en', 'char_Harumasa', english)
})

/** Harumasa's sheet at level 60 and Core F */
function harumasaSheet(potential: number, gleaming_edge: number) {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core: 6,
        potential,
      })
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    conditionalEntries(key, key, null)('gleaming_edge', gleaming_edge),
  ])
  return render(
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}

// HakushinData c89ce79, character/1201.json:1933 (base kit) and 2010 (enhanced)
it.each([
  { potential: 0, stacks: 6, crit_: [], crit_dmg_: [] },
  { potential: 1, stacks: 0, crit_: [25], crit_dmg_: [] },
  { potential: 1, stacks: 6, crit_: [25], crit_dmg_: [72] },
  { potential: 6, stacks: 1, crit_: [25], crit_dmg_: [12] },
])(
  'shows the Ultimate Core CRIT rows from Potential Lv. 1 (Lv. $potential, $stacks Gleaming Edge)',
  ({ potential, stacks, crit_, crit_dmg_ }) => {
    const view = harumasaSheet(potential, stacks)
    const inCore = (values: number[]) =>
      values.map((value) => ({ section: core, value }))
    expect(rows(view, 'Ultimate CRIT Rate')).toEqual(inCore(crit_))
    expect(rows(view, 'Ultimate CRIT DMG')).toEqual(inCore(crit_dmg_))
    // Slash has both buffs in the base kit too
    expect(rows(view, 'Dash CRIT Rate')).toEqual(inCore([25]))
    expect(rows(view, 'Dash CRIT DMG')).toEqual(
      inCore(stacks ? [12 * stacks] : [])
    )
  }
)

it('names every attack that Gleaming Edge buffs, and when', () => {
  const view = harumasaSheet(0, 0)
  const label = view.getByText(
    'Gleaming Edge stacks, which raise the CRIT DMG of Dash Attack: Hiten no Tsuru - Slash and, from Potential Lv. 1, Chasing Thunder and Ultimate'
  )
  expect(section(view, label)).toBe(core)
})
