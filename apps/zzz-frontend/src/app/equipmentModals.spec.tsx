import { createTestDBStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import PageCharacter from '@genshin-optimizer/zzz/page-characters'
import { theme } from '@genshin-optimizer/zzz/theme'
import {
  CharacterSingleSelectionModal,
  DiscEditor,
  DiscEditorSnackbarProvider,
  DiscSwapModal,
  WengineEditor,
  WengineSelectionModal,
  WengineSwapModal,
} from '@genshin-optimizer/zzz/ui'
import { ThemeProvider } from '@mui/material'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { createInstance } from 'i18next'
import { type ReactNode, StrictMode, useState } from 'react'
import { I18nextProvider } from 'react-i18next'

import { MemoryRouter } from 'react-router-dom'
import disc from '../../../../libs/zzz/localization/assets/locales/en/disc.json'
import page_characters from '../../../../libs/zzz/localization/assets/locales/en/page_characters.json'

const i18n = createInstance()
beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    resources: {
      en: { disc, page_characters, charNames_gen: { Anby: 'Anby' } },
    },
  })
})

function page(database: ZzzDatabase, children: ReactNode) {
  return (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <DatabaseContext.Provider
          value={{ database, databases: [database], setDatabase: () => {} }}
        >
          {children}
        </DatabaseContext.Provider>
      </ThemeProvider>
    </I18nextProvider>
  )
}

it('skips inventory reads and agent filtering while equipment modals are closed', () => {
  const db = new ZzzDatabase(1, createTestDBStorage())
  const discReads = vi.spyOn(db.discs, 'values', 'get')
  const engineReads = vi.spyOn(db.wengines, 'values', 'get')
  const filter = vi.fn(() => true)
  const closed = { show: false, onHide: vi.fn(), onSelect: vi.fn() }
  const swap = { show: false, onChangeId: vi.fn(), onClose: vi.fn() }
  render(
    page(
      db,
      <>
        <CharacterSingleSelectionModal {...closed} characterFilter={filter} />
        <WengineSelectionModal {...closed} />
        <WengineEditor wengineId="" />
        <DiscSwapModal {...swap} disc={undefined} slotKey="1" />
        <WengineSwapModal {...swap} wengineId="" wengineTypeKey="attack" />
      </>
    )
  )
  act(() => {
    db.displayCharacter.set({ ascending: true })
  })
  expect(discReads).not.toHaveBeenCalled()
  expect(engineReads).not.toHaveBeenCalled()
  expect(filter).not.toHaveBeenCalled()
})

it('waits for a screenshot to open the editor and queues each pasted image once', async () => {
  const db = new ZzzDatabase(1, createTestDBStorage())
  const comparisons = vi.spyOn(db.discs, 'findDups')
  // Hold image decoding in flight so the queue stays visible.
  vi.stubGlobal('createImageBitmap', () => new Promise(() => {}))
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  function Editor() {
    const [show, setShow] = useState(false)
    return (
      <DiscEditorSnackbarProvider>
        <input aria-label="Search" />
        <DiscEditor
          allowUpload
          disc={{}}
          show={show}
          onShow={() => setShow(true)}
          onClose={() => setShow(false)}
        />
      </DiscEditorSnackbarProvider>
    )
  }
  render(
    page(
      db,
      <StrictMode>
        <Editor />
      </StrictMode>
    )
  )
  const files = [new File(['image'], 'disc.png', { type: 'image/png' })]
  fireEvent.paste(screen.getByLabelText('Search'), { clipboardData: { files } })
  fireEvent.paste(window, { clipboardData: { files: [] } })
  expect(screen.queryByText('Disc Editor')).toBeNull()
  expect(comparisons).not.toHaveBeenCalled()

  fireEvent.paste(window, { clipboardData: { files } })
  fireEvent.paste(window, { clipboardData: { files } })
  const queue = await screen.findByText(
    /Screenshots in file-queue/,
    {},
    { timeout: 5000 }
  )
  expect(queue.textContent).toContain('file-queue: 2')
  fireEvent.paste(window, { clipboardData: { files } })
  expect(queue.textContent).toContain('file-queue: 3')
  fireEvent.click(
    screen.getByRole('button', { name: 'How to scan screenshots' })
  )
  expect(
    await screen.findByAltText('Full game inventory screenshot')
  ).toBeTruthy()
  expect(screen.getByAltText('Cropped Drive Disc details')).toBeTruthy()
})

it('validates an existing disc immediately when its editor mounts', async () => {
  const db = new ZzzDatabase(1, createTestDBStorage())
  db.discs.set('spare', {
    setKey: 'AstralVoice',
    rarity: 'S',
    slotKey: '4',
    mainStatKey: 'hp_',
    level: 0,
    substats: [
      { key: 'atk_', upgrades: 1 },
      { key: 'def_', upgrades: 1 },
      { key: 'crit_', upgrades: 1 },
    ],
    location: '',
    lock: false,
    trash: false,
  })
  render(
    page(
      db,
      <DiscEditorSnackbarProvider>
        <DiscEditor
          show
          disc={db.discs.get('spare')!}
          onClose={vi.fn()}
          onShow={vi.fn()}
        />
      </DiscEditorSnackbarProvider>
    )
  )
  const save = await screen.findByRole<HTMLButtonElement>(
    'button',
    { name: 'Save Disc' },
    { timeout: 5000 }
  )
  expect(save.disabled).toBe(false)
})

it('keeps idle agent cards still and shows updated mindscapes before opening the editor', async () => {
  const db = new ZzzDatabase(1, createTestDBStorage())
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
  render(
    page(
      db,
      <MemoryRouter initialEntries={['/characters']}>
        <PageCharacter />
      </MemoryRouter>
    )
  )
  act(() => {
    db.chars.getOrCreate('Anby')
  })
  expect(screen.getByRole('button', { name: '1' })).toBeTruthy()
  const card = screen.getByRole('button', { name: /Anby/ })
  const background = screen
    .getAllByText('Anby')
    .filter((el) => el.getAttribute('aria-hidden') === 'true')
  expect(background.length).toBeGreaterThan(0)
  for (const text of background)
    expect(getComputedStyle(text).animationPlayState).toBe('paused')
  expect(card.textContent).toContain('M0')
  act(() => {
    db.chars.set('Anby', { mindscape: 2 })
  })
  expect(card.textContent).toContain('M2')
  expect(screen.queryByText('Delete Character')).toBeNull()
  fireEvent.click(card)
  expect(
    await screen.findByText('Delete Character', {}, { timeout: 60000 })
  ).toBeTruthy()
}, 70000)

it('retains the W-Engine swap search across closes and still permits unequipping', () => {
  const db = new ZzzDatabase(1, createTestDBStorage())
  const onChangeId = vi.fn()
  const onClose = vi.fn()
  const modal = (show: boolean) =>
    page(
      db,
      <WengineSwapModal
        show={show}
        onChangeId={onChangeId}
        onClose={onClose}
        wengineId="equipped"
        wengineTypeKey="attack"
      />
    )
  const { rerender } = render(modal(true))
  fireEvent.change(screen.getByRole('textbox'), {
    target: { value: 'Brimstone' },
  })
  rerender(modal(false))
  expect(screen.queryByRole('textbox')).toBeNull()
  rerender(modal(true))
  expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('Brimstone')
  fireEvent.click(screen.getByText('button.unequipWengine'))
  expect(onChangeId).toHaveBeenCalledWith('')
  expect(onClose).toHaveBeenCalled()
})
