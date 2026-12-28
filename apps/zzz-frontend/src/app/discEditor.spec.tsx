import { createTestDBStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  DiscEditor,
  DiscEditorSnackbarProvider,
  useDiscEditorSnackbar,
} from '@genshin-optimizer/zzz/ui/disc-editor'
// The editor imports its body on demand. Load it before the tests start.
import '@genshin-optimizer/zzz/ui/disc-editor-body'
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from '@testing-library/react'
import { StrictMode, useState } from 'react'
import discNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/discNames_gen.json'
import disc from '../../../../libs/zzz/localization/assets/locales/en/disc.json'
import { addEditorDisc, page } from './equipmentModalTestUtils'

it('dismisses only the chosen message when several disc edits finish together', () => {
  const db = new ZzzDatabase(1, createTestDBStorage())
  const { result } = renderHook(useDiscEditorSnackbar, {
    wrapper: ({ children }) =>
      page(
        db,
        <DiscEditorSnackbarProvider>{children}</DiscEditorSnackbarProvider>
      ),
  })
  act(() => {
    result.current('added')
    result.current('duplicate')
    result.current('updated')
  })
  const messages = screen.getAllByRole('alert')
  expect(messages).toHaveLength(3)
  fireEvent.click(within(messages[1]).getByRole('button', { name: 'Close' }))
  expect(screen.queryByText(disc.editor.dupeDisc)).toBeNull()
  expect(screen.getByText(disc.editor.discAdded)).toBeTruthy()
  expect(screen.getByText(disc.editor.discUpdated)).toBeTruthy()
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
          disc={{}}
          show={show}
          onShowForUpload={() => setShow(true)}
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
  fireEvent.paste(screen.getByLabelText('Search'), {
    clipboardData: { files },
  })
  fireEvent.paste(window, { clipboardData: { files: [] } })
  expect(screen.queryByText('Disc Editor')).toBeNull()
  expect(comparisons).not.toHaveBeenCalled()

  fireEvent.paste(window, { clipboardData: { files } })
  fireEvent.paste(window, { clipboardData: { files } })
  // Inside `act`, React shows the loaded editor without its 300 ms pause.
  await act(() => vi.dynamicImportSettled())
  const queue = await screen.findByText(/Screenshots in file-queue/)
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

async function openDiscEditor(mode: 'empty' | 'spare' | 'equipped') {
  const db = new ZzzDatabase(1, createTestDBStorage())
  const onClose = vi.fn()
  if (mode !== 'empty')
    addEditorDisc(db, mode, {
      location: mode === 'equipped' ? 'Anby' : '',
      lock: mode === 'equipped',
    })
  const view = render(
    page(
      db,
      <DiscEditorSnackbarProvider>
        <DiscEditor show disc={db.discs.get(mode) ?? {}} onClose={onClose} />
      </DiscEditorSnackbarProvider>
    )
  )
  await act(() => vi.dynamicImportSettled())
  const dialog = await screen.findByRole('dialog', { name: 'Disc Editor' })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  onTestFinished(() => {
    confirm.mockRestore()
  })
  const unmountEditor = () =>
    view.rerender(
      page(db, <DiscEditorSnackbarProvider>{null}</DiscEditorSnackbarProvider>)
    )
  return { db, dialog, confirm, onClose, unmountEditor }
}

it('waits for set and slot choices before showing dependent disc controls', async () => {
  await openDiscEditor('empty')
  const input = screen.getByRole('combobox', { name: 'Choose a disc set' })
  expect(screen.queryByLabelText('Level')).toBeNull()
  fireEvent.mouseDown(input)
  fireEvent.click(
    await screen.findByRole('option', { name: discNames_gen.AstralVoice })
  )
  expect(screen.queryByLabelText('Level')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Slot 5' }))
  const level = screen.getByRole<HTMLInputElement>('textbox', {
    name: 'Level',
  })
  fireEvent.click(screen.getByRole('button', { name: 'Set level to 3' }))
  expect(level.value).toBe('3')
  expect(
    screen.getByRole('button', { name: 'Slot 5', pressed: true })
  ).toBeTruthy()
  expect(screen.getByRole('combobox', { name: 'Disc owner' })).toBeTruthy()
})

it('validates an existing disc immediately and closes an unchanged disc without prompting', async () => {
  const { dialog, confirm, onClose } = await openDiscEditor('spare')
  const save = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Save Disc',
  })
  expect(save.disabled).toBe(false)
  fireEvent.keyDown(dialog, { key: 'Escape' })
  expect(confirm).not.toHaveBeenCalled()
  expect(onClose).toHaveBeenCalledOnce()
})

it('confirms discarding changes until the original values are restored', async () => {
  const { confirm, onClose } = await openDiscEditor('spare')
  const lock = screen.getByRole('button', {
    name: 'Lock disc',
    pressed: false,
  })
  fireEvent.click(lock)
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(confirm).toHaveBeenCalledWith(disc.editor.clearPrompt)
  expect(onClose).not.toHaveBeenCalled()
  fireEvent.click(lock)
  fireEvent.click(screen.getByRole('button', { name: 'Close disc editor' }))
  expect(confirm).toHaveBeenCalledOnce()
  expect(onClose).toHaveBeenCalledOnce()
})

it('uses the saved lock and owner when confirming deletion, even after an unsaved unlock', async () => {
  const { db, confirm } = await openDiscEditor('equipped')
  fireEvent.click(
    screen.getByRole('button', { name: 'Lock disc', pressed: true })
  )
  const remove = screen.getByRole('button', { name: 'Delete' })
  fireEvent.click(remove)
  const message = confirm.mock.calls[0]?.[0]
  expect(message).toContain(disc.editor.lockedWarning)
  expect(message).toContain(discNames_gen.AstralVoice)
  expect(message).toContain('Slot 4')
  expect(message).toContain('Equipped by Anby')
  expect(db.discs.get('equipped')).toBeDefined()
  confirm.mockReturnValue(true)
  fireEvent.click(remove)
  expect(db.discs.get('equipped')).toBeUndefined()
  expect(db.chars.get('Anby')?.equippedDiscs['4']).toBe('')
})

it('identifies an unlocked inventory disc without a lock warning', async () => {
  const { confirm } = await openDiscEditor('spare')
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
  expect(confirm.mock.calls[0]?.[0]).toContain(disc.editor.inInventory)
  expect(confirm.mock.calls[0]?.[0]).not.toContain(disc.editor.lockedWarning)
})

it('undoes an owner change from the editor without reverting other saved edits', async () => {
  const { db } = await openDiscEditor('spare')
  fireEvent.click(screen.getByRole('button', { name: 'Lock disc' }))
  const owner = screen.getByRole('combobox', { name: 'Disc owner' })
  fireEvent.mouseDown(owner)
  fireEvent.click(await screen.findByRole('option', { name: 'Anby' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save Disc' }))
  expect(db.discs.get('spare')).toMatchObject({ location: 'Anby', lock: true })
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(db.discs.get('spare')).toMatchObject({ location: '', lock: true })
})

it('keeps Undo available after a character equipment editor closes on save', async () => {
  const { db, unmountEditor } = await openDiscEditor('spare')
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Disc owner' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Anby' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save Disc' }))
  unmountEditor()
  expect(db.discs.get('spare')?.location).toBe('Anby')
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(db.discs.get('spare')?.location).toBe('')
})

it('keeps the editor open when a saved copy no longer exists', async () => {
  const { db } = await openDiscEditor('spare')
  act(() => {
    db.discs.remove('spare')
  })
  fireEvent.click(screen.getByRole('button', { name: 'Save Disc' }))
  expect(screen.getByText(disc.move.failed)).toBeTruthy()
  expect(db.discs.get('spare')).toBeUndefined()
  expect(screen.getByRole('button', { name: 'Save Disc' })).toBeTruthy()
})
