import { SandboxStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import PageCharacter from '@genshin-optimizer/zzz/page-characters'
import { theme } from '@genshin-optimizer/zzz/theme'
import { getContrastRatio, ThemeProvider } from '@mui/material'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import page_characters from '../../../../libs/zzz/localization/assets/locales/en/page_characters.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'

const i18n = createInstance()
beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    interpolation: { escapeValue: false },
    resources: { en: { charNames_gen, page_characters, ui } },
  })
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width'),
    addEventListener() {},
    removeEventListener() {},
  }))
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
})
afterAll(() => vi.unstubAllGlobals())

function renderRoster(database: ZzzDatabase) {
  render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <DatabaseContext.Provider
          value={{ database, databases: [database], setDatabase: () => {} }}
        >
          <MemoryRouter initialEntries={['/characters']}>
            <PageCharacter />
          </MemoryRouter>
        </DatabaseContext.Provider>
      </ThemeProvider>
    </I18nextProvider>
  )
}

it('keeps the full agent name available and names the whole card as an edit action', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  db.chars.getOrCreate('OrphieMagus')
  renderRoster(db)

  const card = screen.getByRole('button', { name: 'Edit Orphie & Magus' })
  expect(within(card).getByTitle('Orphie & Magus').textContent).toBe(
    'Orphie & Magus'
  )
})

it('describes the visible level, Mindscape and each skill as the agent changes', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  db.chars.getOrCreate('Soldier0Anby')
  db.chars.set('Soldier0Anby', {
    level: 58,
    mindscape: 2,
    basic: 11,
    dodge: 8,
    assist: 7,
    special: 10,
    chain: 9,
    core: 0,
  })
  renderRoster(db)

  const name = 'Edit Soldier 0 - Anby'
  const card = screen.getByRole('button', {
    name,
    description:
      'Level 58 of 60. Mindscape 2. Basic Attack 11, Dodge 8, Assist 7, Special Attack 10, Chain Attack 9, Core Skill 0.',
  })
  expect(within(card).getByText('M2')).toBeTruthy()
  expect(within(card).getByText('11')).toBeTruthy()
  expect(within(card).getByText('0')).toBeTruthy()

  act(() => {
    db.chars.set('Soldier0Anby', {
      level: 60,
      mindscape: 3,
      basic: 12,
      core: 5,
    })
  })
  const updated = screen.getByRole('button', {
    name,
    description:
      'Level 60 of 60. Mindscape 3. Basic Attack 12, Dodge 8, Assist 7, Special Attack 10, Chain Attack 9, Core Skill 5.',
  })
  expect(within(updated).getByText('M3')).toBeTruthy()
  expect(within(updated).getByText('12')).toBeTruthy()
  expect(within(updated).getByText('5')).toBeTruthy()
})

it('keeps the small level cap legible against the roster card', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  db.chars.getOrCreate('Anby')
  renderRoster(db)

  const card = screen.getByRole('button', { name: 'Edit Anby' })
  const cap = within(card).getByText('/ 60')
  let surface = cap
  while (
    surface.parentElement &&
    getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)'
  )
    surface = surface.parentElement
  expect(
    getContrastRatio(
      getComputedStyle(cap).color,
      getComputedStyle(surface).backgroundColor
    )
  ).toBeGreaterThanOrEqual(4.5)
})

it('opens the selected agent for editing when two names are similar', async () => {
  const storage = new SandboxStorage()
  const db = new ZzzDatabase(1, storage)
  db.chars.getOrCreate('Anby')
  db.chars.getOrCreate('Soldier0Anby')
  renderRoster(db)

  expect(screen.getByRole('button', { name: 'Edit Anby' })).toBeTruthy()
  const card = screen.getByRole('button', { name: 'Edit Soldier 0 - Anby' })
  expect(card).toBeInstanceOf(HTMLButtonElement)
  expect(card.tabIndex).toBe(0)
  fireEvent.click(card)
  const mindscape = await screen.findByLabelText(
    /M2\s*Mindscape/,
    {},
    { timeout: 60000 }
  )
  fireEvent.click(mindscape)
  const saved = new ZzzDatabase(1, storage)
  expect(saved.chars.get('Soldier0Anby')?.mindscape).toBe(2)
  expect(saved.chars.get('Anby')?.mindscape).toBe(0)
}, 70000)
