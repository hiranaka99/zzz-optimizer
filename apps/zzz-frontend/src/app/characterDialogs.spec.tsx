import { createTestDBStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { type BackendModule, createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import page_characters from '../../../../libs/zzz/localization/assets/locales/en/page_characters.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'
import { CharactersRoute } from './CharactersRoute'

async function renderCharacters(namesReady?: Promise<void>) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  const database = new ZzzDatabase(1, createTestDBStorage())
  const i18n = createInstance()
  if (namesReady) {
    i18n.use<BackendModule>({
      type: 'backend',
      init() {},
      read(_, namespace, done) {
        if (namespace === 'charNames_gen')
          void namesReady.then(() => done(null, charNames_gen))
        else done(null, {})
      },
    })
  }
  await i18n.init({
    lng: 'en',
    interpolation: { escapeValue: false },
    ns: ['ui', 'page_characters'],
    fallbackLng: false,
    partialBundledLanguages: !!namesReady,
    resources: {
      en: { page_characters, ui, ...(namesReady ? {} : { charNames_gen }) },
    },
  })
  render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <DatabaseContext.Provider
          value={{ database, databases: [database], setDatabase: () => {} }}
        >
          <MemoryRouter initialEntries={['/characters']}>
            <CharactersRoute />
          </MemoryRouter>
        </DatabaseContext.Provider>
      </ThemeProvider>
    </I18nextProvider>
  )
  if (!namesReady)
    await screen.findByRole(
      'button',
      { name: 'Add Character' },
      { timeout: 60000 }
    )
  return database
}

it('announces roster loading while waiting for character names', async () => {
  const { promise, resolve } = Promise.withResolvers<void>()
  const database = await renderCharacters(promise)
  act(() => {
    database.chars.getOrCreate('Anby')
  })
  expect(screen.getByRole('status').textContent).toBe('Loading characters…')
  await act(async () => resolve())
  expect(
    await screen.findByRole('button', { name: /Anby/ }, { timeout: 60000 })
  ).toBeTruthy()
  expect(screen.queryByText('Loading characters…')).toBeNull()
}, 70000)

it('keeps focus in Add Character until Close and focuses search on reopening', async () => {
  await renderCharacters()
  const add = screen.getByRole('button', { name: 'Add Character' })
  await act(async () => add.focus())
  fireEvent.click(add)
  const picker = within(screen.getByRole('dialog', { name: 'Add Character' }))
  await act(async () => add.focus())
  expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true)
  await act(async () => {
    fireEvent.click(picker.getByRole('button', { name: 'Close' }))
  })
  expect(document.activeElement).toBe(add)
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(add)
  const reopened = within(screen.getByRole('dialog', { name: 'Add Character' }))
  expect(await reopened.findByRole('button', { name: /Nicole/ })).toBeTruthy()
  expect(document.activeElement).toBe(
    reopened.getByRole('textbox', { name: 'Character Name' })
  )
})

it('focuses search in Add Character and returns to Add on Escape', async () => {
  await renderCharacters()
  const add = screen.getByRole('button', { name: 'Add Character' })
  await act(async () => add.focus())
  fireEvent.click(add)
  const picker = within(screen.getByRole('dialog', { name: 'Add Character' }))
  expect(picker.getByRole('heading', { name: 'Add Character' })).toBeTruthy()
  expect(picker.getByRole('button', { name: 'Close' })).toBeTruthy()
  const search = picker.getByRole('textbox', { name: 'Character Name' })
  expect(document.activeElement).toBe(search)
  await act(async () => {
    fireEvent.keyDown(search, { key: 'Escape' })
  })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(add)
})

it('can close a loading editor without reopening when it finishes', async () => {
  const database = await renderCharacters()
  act(() => {
    database.chars.getOrCreate('Anby')
  })
  const card = screen.getByRole('button', { name: /Anby/ })
  await act(async () => card.focus())
  fireEvent.click(card)
  const editor = within(screen.getByRole('dialog', { name: 'Edit Anby' }))
  expect(editor.getByRole('heading', { name: 'Edit Anby' })).toBeTruthy()
  expect(editor.getByRole('status').textContent).toMatch(/loading/i)
  fireEvent.click(editor.getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(card)
  await act(async () => vi.dynamicImportSettled())
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(card)
}, 70000)

it('returns to Add if the original card is removed while editing', async () => {
  const database = await renderCharacters()
  act(() => {
    database.chars.getOrCreate('Anby')
  })
  const card = screen.getByRole('button', { name: /Anby/ })
  await act(async () => card.focus())
  fireEvent.click(card)
  const editor = screen.getByRole('dialog', { name: 'Edit Anby' })
  act(() => {
    database.chars.remove('Anby')
  })
  await act(async () => {
    fireEvent.keyDown(editor, { key: 'Escape' })
  })
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Add Character' })
  )
})

it('keeps focus in the editor after selection and returns to Add on close', async () => {
  const database = await renderCharacters()
  const add = screen.getByRole('button', { name: 'Add Character' })
  await act(async () => add.focus())
  fireEvent.click(add)
  const picker = within(screen.getByRole('dialog', { name: 'Add Character' }))
  const candidate = picker.getByRole('button', { name: /Nicole/ })
  await act(async () => candidate.focus())
  fireEvent.click(candidate)
  const editor = await screen.findByRole('dialog', { name: 'Edit Nicole' })
  await within(editor).findByRole(
    'button',
    { name: 'Delete Character' },
    { timeout: 60000 }
  )
  expect(database.chars.get('Nicole')).toBeDefined()
  expect(editor.contains(document.activeElement)).toBe(true)
  await act(async () => {
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Add Character' })
  )
}, 70000)
