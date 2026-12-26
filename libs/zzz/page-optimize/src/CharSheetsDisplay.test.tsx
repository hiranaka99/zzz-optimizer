import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import { CharacterContext } from '@genshin-optimizer/zzz/db-ui'
import { incompleteCharSheets } from '@genshin-optimizer/zzz/formula-ui'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { CharSheetSection } from './CharSheetsDisplay'

// Only the warning above the sheet is under test
vi.mock('@genshin-optimizer/zzz/formula-ui', async (load) => ({
  ...(await load<typeof import('@genshin-optimizer/zzz/formula-ui')>()),
  CharMechanicsGroupedDisplay: () => null,
}))

const renderSheet = (key: CharacterKey) =>
  render(
    <ThemeProvider theme={theme}>
      <CharacterContext.Provider
        value={{ ...initialCharacterData(key), key } as never}
      >
        <CharSheetSection />
      </CharacterContext.Provider>
    </ThemeProvider>
  )

it('shows Norma’s note with links to its issues', () => {
  const { note, issues } = incompleteCharSheets.Norma!
  renderSheet('Norma')
  const warning = screen.getByRole('alert')
  expect(warning.textContent).toContain(note)
  expect(
    within(warning)
      .getAllByRole('link')
      .map((link) => [link.textContent, link.getAttribute('href')])
  ).toEqual(
    issues.map((issue) => [
      `#${issue}`,
      `https://github.com/hiranaka99/zzz-optimizer/issues/${issue}`,
    ])
  )
})

it('shows no warning for an Agent without a note', () => {
  renderSheet('Seth')
  expect(screen.queryByRole('alert')).toBeNull()
})
