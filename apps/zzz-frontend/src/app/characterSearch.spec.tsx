import { SandboxStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import PageCharacter from '@genshin-optimizer/zzz/page-characters'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { fireEvent, render, screen } from '@testing-library/react'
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
    defaultNS: 'ui',
    resources: { en: { ui, page_characters, charNames_gen } },
  })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width'),
    addEventListener() {},
    removeEventListener() {},
  }))
})
afterAll(() => vi.unstubAllGlobals())

function openCharacters(
  view: 'Characters' | 'Add Character',
  translations = i18n
) {
  const storage = new SandboxStorage()
  const database = new ZzzDatabase(1, storage)
  database.chars.getOrCreate('Anby')
  database.chars.getOrCreate('Soldier0Anby')
  database.chars.getOrCreate('Soldier11')
  render(
    <I18nextProvider i18n={translations}>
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
  if (view === 'Add Character')
    fireEvent.click(screen.getByRole('button', { name: 'Add Character' }))
  const search = screen.getByRole('textbox', { name: 'Character Name' })
  return {
    search: (value: string) => fireEvent.change(search, { target: { value } }),
    storage,
  }
}

describe.each(['Characters', 'Add Character'] as const)('%s', (view) => {
  it('finds the card by its displayed name, compact key and partial input', () => {
    const { search } = openCharacters(view)
    for (const value of [
      charNames_gen.Soldier0Anby,
      'Soldier0Anby',
      'iEr  0—AN',
    ]) {
      search(value)
      expect(
        screen.getByRole('button', { name: /Soldier 0 - Anby/ })
      ).toBeTruthy()
      expect(screen.queryByRole('button', { name: /Soldier 11/ })).toBeNull()
    }
    search('no such soldier')
    expect(screen.queryAllByRole('button', { name: /Soldier/ })).toHaveLength(0)
    search('  — ! ')
    expect(screen.getAllByRole('button', { name: /Soldier/ })).toHaveLength(2)
  })

  it('matches either the localized card label or the original key when they differ', () => {
    // The shipped English labels normalize to their keys. Simulate a distinct translation.
    const translations = i18n.cloneInstance({ forkResourceStore: true })
    translations.addResource(
      'en',
      'charNames_gen',
      'Soldier0Anby',
      'Agent Zulu'
    )
    const { search } = openCharacters(view, translations)
    for (const value of ['ENt-Zu', 'Soldier0Anby']) {
      search(value)
      expect(screen.getByRole('button', { name: /Agent Zulu/ })).toBeTruthy()
    }
  })

  it('sorts by the displayed names in both directions and keeps new agents first', () => {
    const translations = i18n.cloneInstance({ forkResourceStore: true })
    translations.addResources('en', 'charNames_gen', {
      Anby: 'Agent Bravo',
      Soldier0Anby: 'Agent Zulu',
      Soldier11: 'Agent Alpha',
      Nicole: 'Agent Charlie',
    })
    const { search, storage } = openCharacters(view, translations)
    search('agent')
    const newAgents = view === 'Add Character' ? ['Agent Charlie'] : []
    const names = () =>
      screen
        .getAllByRole('button', { name: /Agent / })
        .map((card) => card.textContent?.match(/Agent [A-Z][a-z]+/)?.[0])
    fireEvent.click(screen.getByRole('button', { name: 'Level' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Name' }))
    expect(names()).toEqual([
      ...newAgents,
      'Agent Zulu',
      'Agent Bravo',
      'Agent Alpha',
    ])
    fireEvent.click(screen.getByRole('button', { name: 'Descending' }))
    expect(names()).toEqual([
      ...newAgents,
      'Agent Alpha',
      'Agent Bravo',
      'Agent Zulu',
    ])
    expect([...new ZzzDatabase(1, storage).chars.keys].sort()).toEqual([
      'Anby',
      'Soldier0Anby',
      'Soldier11',
    ])
  })
})

it('adds only the selected match when two names include Billy', () => {
  const { search, storage } = openCharacters('Add Character')
  search('billy')
  expect(screen.getAllByRole('button', { name: /Billy/ })).toHaveLength(2)
  fireEvent.click(screen.getByRole('button', { name: /Starlight - Billy/ }))
  const saved = new ZzzDatabase(1, storage)
  expect(saved.chars.get('StarlightBilly')).toBeDefined()
  expect(saved.chars.get('Billy')).toBeUndefined()
})
