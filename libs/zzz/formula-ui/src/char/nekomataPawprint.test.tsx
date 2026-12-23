import type { FormulaRef } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { render } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Nekomata_gen.json'
import english from '../../../localization/assets/locales/en/char_Nekomata.json'
import { refFromJoinedRow } from '../catalogListing'
import { calc, text } from '../formulaTestUtils'
import { useCharCatalogRows } from '../hooks'
import {
  OptTargetSelectedLabel,
  useTargetOptionLabel,
} from '../optTargetDisplay'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Nekomata'
const pawprint = 'Super Mean Pawprint DMG (once every 1s during Pawpad Ambush)'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Nekomata_gen', generated)
  i18n.addResourceBundle('en', 'char_Nekomata', english)
})
afterEach(() => {
  vi.unstubAllEnvs()
})

/** The hits the target picker offers, as it names them */
function Targets({ potential }: { potential: number }) {
  const build = calc(key, { potential })
  const { rows } = useCharCatalogRows(key, build)
  const labelFor = useTargetOptionLabel(key, build)
  return rows.map((row) => (
    <li key={`${row.entry.sheet}:${row.entry.name}`}>
      {labelFor(refFromJoinedRow(row)!)}
    </li>
  ))
}

// 3.4 HakushinData c89ce79, character/1021.json:1627
it.each([
  [0, 0],
  [1, 1],
  [6, 1],
])(
  'at Potential Lv. %i has %i Super Mean Pawprint on the sheet and in the target list',
  (potential, count) => {
    // Zero rows show in development, so they can't pass for a hidden row
    vi.stubEnv('NODE_ENV', 'development')
    const sheet = render(
      <VelinaSheet main={key} calc={calc(key, { potential })}>
        <CharMechanicsGroupedDisplay charKey={key} />
      </VelinaSheet>
    )
    const rows = sheet.queryAllByText(pawprint)
    expect(rows.map((row) => section(sheet, row))).toEqual(
      Array(count).fill(generated.core.name)
    )
    for (const row of rows)
      expect(
        Number(row.closest('li')!.textContent!.match(/[\d.]+$/)?.[0])
      ).toBeGreaterThan(0)
    sheet.unmount()

    const targets = render(
      <ThemeProvider theme={theme}>
        <Targets potential={potential} />
      </ThemeProvider>
    )
    const names = targets.getAllByRole('listitem').map((el) => el.textContent)
    expect(names.length).toBeGreaterThan(10)
    expect(names.filter((name) => /pawprint/i.test(name!))).toEqual(
      Array(count).fill(pawprint)
    )
  }
)

it('names Super Mean Pawprint as the selected target', () => {
  const formulaRef: FormulaRef = {
    sheet: key,
    name: 'super_mean_pawprint_dmg',
    dim: 'standardDmg',
  }
  expect(text(<OptTargetSelectedLabel formulaRef={formulaRef} />)).toBe(
    pawprint
  )
})
