import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import PageCharacter from '@genshin-optimizer/zzz/page-characters'
import PageOptimize from '@genshin-optimizer/zzz/page-optimize'
import { getCharStat } from '@genshin-optimizer/zzz/stats'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import page_characters from '../../../../libs/zzz/localization/assets/locales/en/page_characters.json'
import page_optimize from '../../../../libs/zzz/localization/assets/locales/en/page_optimize.json'
import page_wengine from '../../../../libs/zzz/localization/assets/locales/en/page_wengine.json'
import sheet from '../../../../libs/zzz/localization/assets/locales/en/sheet.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'

const i18n = createInstance()
beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    resources: {
      en: {
        charNames_gen,
        page_characters,
        page_optimize,
        page_wengine,
        sheet,
        ui,
      },
    },
  })
})

beforeEach(() => {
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
afterEach(() => {
  vi.unstubAllGlobals()
})

function renderPage(database: ZzzDatabase, route = '/characters') {
  return render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <DatabaseContext.Provider
          value={{ database, databases: [database], setDatabase: () => {} }}
        >
          <MemoryRouter initialEntries={[route]}>
            {route === '/characters' ? <PageCharacter /> : <PageOptimize />}
          </MemoryRouter>
        </DatabaseContext.Provider>
      </ThemeProvider>
    </I18nextProvider>
  )
}

function filterBy(label: string) {
  fireEvent.click(
    screen.getByRole('button', {
      name: new RegExp(`^${label}, \\d+`),
      pressed: true,
    })
  )
}

function sortAscendingBy(name: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Level' }))
  fireEvent.click(screen.getByRole('menuitem', { name }))
  fireEvent.click(screen.getByRole('button', { name: 'Descending' }))
  expect(screen.getByRole('button', { name })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Ascending' })).toBeTruthy()
}

function filteredRoster() {
  const storage = createTestSandboxStorage()
  const database = new ZzzDatabase(1, storage)
  database.chars.getOrCreate('Anby')
  database.chars.set('Anby', { mindscape: 2 })
  const view = renderPage(database)
  // Shipped agent data in libs/zzz/stats/Data/Characters/Anby.json.
  filterBy('Electric')
  filterBy('Stun')
  filterBy('Rank A')
  sortAscendingBy('Name')
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Anb' } })
  return { database, storage, view }
}

function openPicker() {
  fireEvent.click(screen.getByRole('button', { name: 'Add Character' }))
  return screen.getByRole('textbox')
}

function expectFreshPicker(ownedCount: number) {
  expect(openPicker()).toHaveProperty('value', '')
  expect(screen.getByRole('button', { name: 'Level' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Descending' })).toBeTruthy()
  const badges = screen.getAllByText('NEW')
  expect(badges).toHaveLength(allCharacterKeys.length - ownedCount)
  const owned = screen.getByRole('heading', { name: 'Anby' })
  expect(
    badges.at(-1)!.compareDocumentPosition(owned) &
      Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy()
}

function narrowPickerTo(agent: 'Nicole' | 'Anby') {
  const search = openPicker()
  fireEvent.change(search, { target: { value: agent } })
  // See libs/zzz/stats/Data/Characters/{Anby,Nicole}.json.
  filterBy(agent === 'Anby' ? 'Stun' : 'Support')
  filterBy(agent === 'Anby' ? 'Electric' : 'Ether')
  sortAscendingBy('Rarity')
  return search
}

function expectRoster(query: string) {
  expect(screen.getByRole('textbox')).toHaveProperty('value', query)
  expect(screen.getByRole('button', { name: 'Name' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Ascending' })).toBeTruthy()
  expect(screen.getByRole('button', { name: /Anby/ })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Nicole/ })).toBeNull()
}

it('opens the entire catalog with new agents first from a filtered, sorted roster', () => {
  filteredRoster()
  expectFreshPicker(1)
})

it('keeps the active filters and sort local to each database', () => {
  const { storage, view } = filteredRoster()
  view.unmount()
  const other = new ZzzDatabase(2, createTestSandboxStorage())
  other.chars.getOrCreate('Nicole')
  const otherView = renderPage(other)
  expect(screen.getByRole('button', { name: /Nicole/ })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Level' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Descending' })).toBeTruthy()
  otherView.unmount()
  renderPage(new ZzzDatabase(1, storage))
  expectRoster('')
})

it.each(['Close', 'Escape', 'backdrop'])(
  'discards the picker on %s and keeps the saved roster across reloads',
  (exit) => {
    const { database, storage, view } = filteredRoster()
    const saved = database.displayCharacter.get()
    const search = narrowPickerTo('Nicole')
    expect(database.displayCharacter.getStorage()).toEqual(saved)
    if (exit === 'Close')
      fireEvent.click(screen.getByRole('button', { name: /^Close/ }))
    else if (exit === 'Escape') fireEvent.keyDown(search, { key: 'Escape' })
    else
      fireEvent.click(
        search
          .closest('[role="presentation"]')!
          .querySelector('[aria-hidden="true"]')!
      )
    expectRoster('Anb')
    expectFreshPicker(1)
    view.unmount()
    const reloaded = new ZzzDatabase(1, storage)
    renderPage(reloaded)
    expect(reloaded.displayCharacter.get()).toEqual(saved)
    expectRoster('')
  }
)

it.each(['Nicole', 'Anby'] as const)(
  'opens %s once in the editor without relaxing the roster and forgets the picker query',
  async (agent) => {
    const { database, storage, view } = filteredRoster()
    const saved = database.displayCharacter.get()
    const owned = database.chars.get('Anby')
    narrowPickerTo(agent)
    expect(database.displayCharacter.getStorage()).toEqual(saved)
    fireEvent.click(screen.getByRole('button', { name: new RegExp(agent) }))
    const editorAction = await screen.findByText(
      'Delete Character',
      {},
      { timeout: 60000 }
    )
    const editor = within(
      editorAction.closest<HTMLElement>('[role="presentation"]')!
    )
    expect(editor.getAllByText(agent).length).toBeGreaterThan(0)
    const keys = agent === 'Nicole' ? ['Anby', 'Nicole'] : ['Anby']
    expect(database.chars.keys).toEqual(keys)
    expect(database.chars.get('Anby')).toEqual(owned)
    fireEvent.keyDown(editorAction, { key: 'Escape' })
    expectRoster('Anb')
    expectFreshPicker(keys.length)
    view.unmount()
    const reloaded = new ZzzDatabase(1, storage)
    renderPage(reloaded)
    expect(reloaded.displayCharacter.get()).toEqual(saved)
    expect(reloaded.chars.keys).toEqual(keys)
    expectRoster('')
  },
  70000
)

it('allows changing the Optimize agent and choosing or clearing a teammate other than the main agent', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.dbMeta.set({ optCharKey: 'Anby' })
  database.displayCharacter.set({
    specialtyType: [getCharStat('Anby').specialty],
  })
  renderPage(database, '/optimize')
  fireEvent.click(await screen.findByRole('button', { name: 'Anby' }))
  expect(screen.queryByRole('button', { name: 'None' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /Nicole/ }))
  expect(database.dbMeta.get().optCharKey).toBe('Nicole')
  fireEvent.click(
    await screen.findByRole('button', { name: 'Add First Teammate' })
  )
  expect(screen.queryByRole('button', { name: /Nicole/ })).toBeNull()
  fireEvent.click(screen.getByRole('heading', { name: 'Anby' }))
  expect(database.teams.get('Nicole')?.teammates[1].characterKey).toBe('Anby')
  fireEvent.click(screen.getByRole('button', { name: 'Anby' }))
  fireEvent.click(screen.getByRole('button', { name: 'None' }))
  expect(
    screen.getByRole('button', { name: 'Add First Teammate' })
  ).toBeTruthy()
}, 20000)
