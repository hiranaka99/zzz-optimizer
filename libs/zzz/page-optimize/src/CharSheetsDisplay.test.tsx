import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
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

it.each([
  [
    'Sunna',
    /Cat’s Gaze.*Skill-specific bonuses are excluded because the hit types are unverified/,
  ],
  [
    'Aria',
    /Perfect Pitch Abloom.*Its damage is unavailable if the levels differ/,
  ],
  [
    'ZhuYuan',
    /Physical\/Ether split.*Assist Follow-Up: Defensive Counter counts as Ether DMG.*2nd, 4th and 5th hits of Basic Attack: Don’t Move! count as Physical DMG/,
  ],
] as const)('links %s’s note to the open verification issue', (key, note) => {
  renderSheet(key)
  const warning = screen.getByRole('alert')
  expect(warning.textContent).toMatch(note)
  expect(
    within(warning)
      .getAllByRole('link')
      .map((link) => [link.textContent, link.getAttribute('href')])
  ).toEqual([
    ['#466', 'https://github.com/hiranaka99/zzz-optimizer/issues/466'],
  ])
})

it('does not claim that Zhu Yuan’s Assist Follow-Up misses buffs', () => {
  renderSheet('ZhuYuan')
  expect(screen.getByRole('alert').textContent).not.toMatch(/buff|override/i)
})

it('shows no incomplete-sheet warning for Seth, whose Counter Assist has formulas', () => {
  renderSheet('Seth')
  expect(screen.queryByRole('alert')).toBeNull()
})
