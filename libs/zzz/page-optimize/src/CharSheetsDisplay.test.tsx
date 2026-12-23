import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import { CharacterContext } from '@genshin-optimizer/zzz/db-ui'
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

it('links Sunna’s Cat’s Gaze note to the open issue about its hit type', () => {
  render(
    <ThemeProvider theme={theme}>
      <CharacterContext.Provider
        value={{ ...initialCharacterData('Sunna'), key: 'Sunna' } as never}
      >
        <CharSheetSection />
      </CharacterContext.Provider>
    </ThemeProvider>
  )
  const warning = screen.getByRole('alert')
  expect(warning.textContent).toMatch(
    /Cat’s Gaze.*Skill-specific bonuses are excluded because the hit types are unverified/
  )
  expect(
    within(warning)
      .getAllByRole('link')
      .map((link) => [link.textContent, link.getAttribute('href')])
  ).toEqual([
    ['#466', 'https://github.com/hiranaka99/zzz-optimizer/issues/466'],
  ])
})
