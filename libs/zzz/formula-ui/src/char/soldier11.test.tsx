import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Soldier11_gen.json'
import english from '../../../localization/assets/locales/en/char_Soldier11.json'
import { calc, type Setup } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows, section as sectionOf } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Soldier11'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Soldier11_gen', generated)
  i18n.addResourceBundle('en', 'char_Soldier11', english)
})

/** Soldier 11's sheet at level 60 and Core F */
const soldier11Sheet = (setup: Setup) =>
  render(
    <VelinaSheet main={key} calc={calc(key, setup)}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )

// HakushinData c89ce79, character/1041.json:275-277 and 1960-2036: Potential
// Lv. 1 adds Fire Assault, and Lv. 2 the first Awakened Potential
it.each([
  { potential: 0, fireAssault: 0, awakened: 0 },
  { potential: 1, fireAssault: 1, awakened: 0 },
  { potential: 2, fireAssault: 1, awakened: 1 },
])(
  'shows only what Potential Lv. $potential has',
  ({ potential, fireAssault, awakened }) => {
    const view = soldier11Sheet({ potential })
    const headings = (name: string) =>
      view.queryAllByRole('heading', { name }).length
    expect(headings('Basic Attack: Fire Suppression')).toBe(1)
    expect(headings('Basic Attack: Fire Assault')).toBe(fireAssault)
    expect(headings('Potential')).toBe(awakened)
  }
)

// HakushinData c89ce79, character/1041.json:1890-1891
it('shows one Mindscape 2 row for all three attack types', () => {
  const view = soldier11Sheet({ mindscape: 2, conds: { m2_stacks: 12 } })
  const label = 'Basic Attack, Dash Attack, and Dodge Counter DMG'
  const section = 'Scorching Convergence'
  expect(rows(view, label)).toEqual([{ section, value: 36 }])
  const inSection = [...view.container.querySelectorAll('li')].filter(
    (row) => sectionOf(view, row) === section
  )
  expect(inSection).toHaveLength(1)
})
