import { createTestDBStorage } from '@genshin-optimizer/common/database'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import PageCharacter from '@genshin-optimizer/zzz/page-characters'
import { CharacterSingleSelectionModal } from '@genshin-optimizer/zzz/ui/character'
// The editor imports its body on demand. Load it before the tests start.
import '@genshin-optimizer/zzz/ui/disc-editor-body'
import { DiscSwapModal } from '@genshin-optimizer/zzz/ui/disc-swap'
import {
  WengineEditor,
  WengineSelectionModal,
} from '@genshin-optimizer/zzz/ui/wengine'
import { WengineSwapModal } from '@genshin-optimizer/zzz/ui/wengine-swap'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import wengineNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/wengineNames_gen.json'
import disc from '../../../../libs/zzz/localization/assets/locales/en/disc.json'
import { addEditorDisc, page } from './equipmentModalTestUtils'
import { addDisc } from './gearTestUtils'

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
        <WengineEditor wengineId="" onClose={vi.fn()} />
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

it('keeps catalog focus and descriptions while delaying and dismissing game tooltips', () => {
  vi.useFakeTimers()
  onTestFinished(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  const tick = () =>
    act(() => {
      vi.advanceTimersByTime(600)
    })
  const db = new ZzzDatabase(1, createTestDBStorage())
  const select = vi.fn()
  render(
    page(db, <WengineSelectionModal show onHide={vi.fn()} onSelect={select} />)
  )
  const name = wengineNames_gen.TheVault
  const button = screen.getByText(name).closest('button')!
  const description = button.getAttribute('aria-describedby')
  expect(description).toBeTruthy()
  fireEvent.pointerEnter(button)
  expect(screen.queryByRole('tooltip')).toBeNull()
  tick()
  expect(screen.getByRole('tooltip').textContent).toContain(name)
  fireEvent.keyDown(document, { key: 'Escape' })
  tick()
  expect(screen.queryByRole('tooltip')).toBeNull()
  fireEvent.pointerLeave(button)
  act(() => button.focus())
  tick()
  expect(screen.getByRole('tooltip').textContent).toContain(name)
  expect(document.activeElement).toBe(button)
  expect(button.getAttribute('aria-describedby')).toBe(description)
  // Hovering another result should replace the keyboard preview without moving focus.
  const other = screen
    .getByText(wengineNames_gen.TheBrimstone)
    .closest('button')!
  fireEvent.pointerEnter(other)
  tick()
  expect(screen.getByRole('tooltip').textContent).toContain(
    wengineNames_gen.TheBrimstone
  )
  expect(document.activeElement).toBe(button)
  fireEvent.keyDown(button, { key: 'Escape' })
  tick()
  expect(screen.queryByRole('tooltip')).toBeNull()
  fireEvent.pointerEnter(button)
  fireEvent.click(button)
  fireEvent.pointerEnter(button)
  tick()
  expect(select).toHaveBeenCalledWith('TheVault')
  expect(screen.queryByRole('tooltip')).toBeNull()
  fireEvent.pointerLeave(button)
  fireEvent.pointerEnter(button)
  tick()
  expect(screen.getByRole('tooltip').textContent).toContain(name)
})

it('keeps idle agent cards still and shows updated mindscapes before opening the editor', async () => {
  const db = new ZzzDatabase(1, createTestDBStorage())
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
  expect(screen.getByRole('button', { name: 'Stun, 1' })).toBeTruthy()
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
})

it('selects the exact disc ID even when it matches a slot number', async () => {
  const db = new ZzzDatabase(1, createTestDBStorage())
  addEditorDisc(db, '4', { location: 'Soldier11' })
  const onChangeId = vi.fn()
  const onClose = vi.fn()
  render(
    page(
      db,
      <DiscSwapModal
        show
        disc={undefined}
        slotKey="4"
        onChangeId={onChangeId}
        onClose={onClose}
      />
    )
  )
  const image = await screen.findByAltText('Disc Piece Image')
  expect(screen.getByText(charNames_gen.Soldier11)).toBeTruthy()
  fireEvent.click(image)
  expect(onChangeId).toHaveBeenCalledWith('4')
  expect(onClose).toHaveBeenCalledOnce()
})

it('sorts the discs to swap in the order of the Discs page, after the equipped one', async () => {
  const db = new ZzzDatabase(1, createTestDBStorage())
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-01') })
  onTestFinished(() => {
    vi.useRealTimers()
  })
  const add = (setKey: DiscSetKey, level: number) => {
    vi.advanceTimersByTime(1000)
    return addDisc(db, '4', { setKey, level, substats: [] })
  }
  add('SwingJazz', 12)
  add('PufferElectro', 9)
  const equipped = add('ChaosJazz', 3)
  add('AstralVoice', 15)
  render(
    page(
      db,
      <DiscSwapModal
        show
        disc={db.discs.get(equipped)}
        slotKey="4"
        onChangeId={vi.fn()}
        onClose={vi.fn()}
      />
    )
  )
  await screen.findAllByAltText('Disc Piece Image')
  const sets = () =>
    screen.getAllByText(/^\[4\]/).map((name) => name.textContent.slice(4))
  expect(sets()).toEqual([
    'Chaos Jazz',
    'Astral Voice',
    'Swing Jazz',
    'Puffer Electro',
  ])

  const sort = within(screen.getByRole('group', { name: 'Sort by' }))
  async function sortBy(from: string, to: string) {
    fireEvent.click(sort.getByRole('button', { name: from }))
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: to }))
    })
  }
  await sortBy('Level', 'Set')
  expect(sets()).toEqual([
    'Chaos Jazz',
    'Swing Jazz',
    'Puffer Electro',
    'Astral Voice',
  ])
  fireEvent.click(sort.getByRole('button', { name: 'Descending' }))
  expect(sets()).toEqual([
    'Chaos Jazz',
    'Astral Voice',
    'Puffer Electro',
    'Swing Jazz',
  ])
  expect(db.displayDisc.get()).toMatchObject({
    sortType: 'set',
    ascending: true,
  })
  await sortBy('Set', 'Newest')
  fireEvent.click(sort.getByRole('button', { name: 'Ascending' }))
  expect(sets()).toEqual([
    'Chaos Jazz',
    'Astral Voice',
    'Puffer Electro',
    'Swing Jazz',
  ])
})

it('pages both swap dialogs and resets the count when filters change', async () => {
  let loadMore: () => void
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(
        private report: (entries: { isIntersecting: boolean }[]) => void
      ) {}
      observe(target: Element) {
        expect(target.isConnected).toBe(true)
        loadMore = () => this.report([{ isIntersecting: true }])
      }
      disconnect() {}
    }
  )
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  const db = new ZzzDatabase(1, createTestDBStorage())
  // Add 8 slot-4 discs (6 AstralVoice, 2 SwingJazz) and 1 slot-1 disc so the
  // dialog paginates at the default xs breakpoint (6 per page) and ignores other slots.
  for (let i = 0; i < 6; i++)
    addDisc(db, '4', { setKey: 'AstralVoice', level: 15 - i, substats: [] })
  for (let i = 0; i < 2; i++)
    addDisc(db, '4', { rarity: 'A', level: 3 - i, substats: [] })
  addDisc(db, '1', { setKey: 'AstralVoice', level: 15, substats: [] })

  const discView = render(
    page(
      db,
      <DiscSwapModal
        show
        disc={undefined}
        slotKey="4"
        onChangeId={vi.fn()}
        onClose={vi.fn()}
      />
    )
  )
  const discDialog = screen.getByRole('dialog', {
    name: 'Choose a Drive Disc for slot 4',
  })
  await within(discDialog).findAllByAltText('Disc Piece Image')
  expect(discDialog.textContent).toContain('Showing 6 out of 8 Discs')

  // Filtering to rank A leaves 2 of 8 slot-4 discs and exercises a "/" total.
  fireEvent.click(within(discDialog).getByRole('button', { name: /^A\b/ }))
  expect(discDialog.textContent).toContain('Showing 2 out of 2/8 Discs')
  fireEvent.click(within(discDialog).getByRole('button', { name: /^A\b/ }))
  expect(discDialog.textContent).toContain('Showing 6 out of 8 Discs')
  act(() => loadMore())
  expect(discDialog.textContent).toContain('Showing 8 out of 8 Discs')
  discView.unmount()

  for (let i = 0; i < 8; i++)
    db.wengines.new({
      ...initialWengine('TheBrimstone'),
      level: 60 - i,
    })
  render(
    page(
      db,
      <WengineSwapModal
        show
        onChangeId={vi.fn()}
        onClose={vi.fn()}
        wengineId=""
        wengineTypeKey="attack"
      />
    )
  )
  const wengineDialog = screen.getByRole('dialog', { name: 'Swap W-Engine' })
  expect(wengineDialog.textContent).toContain('Showing 6 out of 8 W-Engines')
  act(() => loadMore())
  expect(wengineDialog.textContent).toContain('Showing 8 out of 8 W-Engines')
})

it('finds a swap candidate by display name and by the previous compact key', () => {
  const db = new ZzzDatabase(1, createTestDBStorage())
  const selected = db.wengines.new(initialWengine('TheBrimstone'))
  const onChangeId = vi.fn()
  db.wengines.new(initialWengine('StarlightEngine'))
  render(
    page(
      db,
      <WengineSwapModal
        show
        onChangeId={onChangeId}
        onClose={vi.fn()}
        wengineId=""
        wengineTypeKey="attack"
      />
    )
  )
  const search = screen.getByRole('textbox', { name: 'W-Engine name' })
  expect(screen.getByText(wengineNames_gen.StarlightEngine)).toBeTruthy()
  const owner = () =>
    screen.getByRole<HTMLInputElement>('combobox', {
      name: /^Owner of The Brimstone,/,
    })
  expect(owner().readOnly).toBe(true)
  act(() => owner().focus())
  expect(owner().readOnly).toBe(false)
  expect(document.activeElement).toBe(owner())
  act(() => search.focus())
  expect(owner().readOnly).toBe(true)
  for (const value of ['The Brimstone', 'theBRIM', 'TheBrimstone']) {
    fireEvent.change(search, { target: { value } })
    expect(screen.getByText(wengineNames_gen.TheBrimstone)).toBeTruthy()
    expect(screen.queryByText(wengineNames_gen.StarlightEngine)).toBeNull()
  }
  fireEvent.click(screen.getByText(wengineNames_gen.TheBrimstone))
  expect(onChangeId).toHaveBeenCalledWith(selected)
})

it('retains the W-Engine swap search across closes and still permits unequipping', () => {
  const db = new ZzzDatabase(1, createTestDBStorage())
  db.wengines.set('equipped', {
    ...initialWengine('TheBrimstone'),
    location: 'Anby',
  })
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
  const dialog = screen.getByRole('dialog', { name: 'Swap W-Engine' })
  expect(dialog.textContent).toContain('Swap W-Engine')
  expect(dialog.textContent).toContain('Showing 1 out of 1 W-Engine')
  expect(screen.getByRole('button', { name: 'Add W-Engine' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy()
  expect(
    screen.getByRole('button', { name: /^Edit The Brimstone,/ })
  ).toBeTruthy()
  fireEvent.change(screen.getByRole('textbox', { name: 'W-Engine name' }), {
    target: { value: 'Brimstone' },
  })
  rerender(modal(false))
  expect(screen.queryByRole('textbox')).toBeNull()
  rerender(modal(true))
  expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('Brimstone')
  fireEvent.click(screen.getByRole('button', { name: 'Unequip W-Engine' }))
  expect(onChangeId).toHaveBeenCalledWith('')
  expect(onClose).toHaveBeenCalled()
})

/** Opens the editor of Anby, who has gear that Billy's can replace. */
async function openAgentEditor() {
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  const db = new ZzzDatabase(1, createTestDBStorage())
  for (const [id, setKey, location] of [
    ['own', 'SwingJazz', 'Anby'],
    ['theirs', 'AstralVoice', 'Billy'],
  ] as const)
    addEditorDisc(db, id, { setKey, location })
  db.wengines.set('engine', {
    ...initialWengine('SteamOven'),
    location: 'Billy',
  })
  render(
    page(
      db,
      <MemoryRouter initialEntries={['/characters/Anby']}>
        <PageCharacter />
      </MemoryRouter>
    )
  )
  await screen.findByRole(
    'button',
    { name: 'Delete Character' },
    { timeout: 60000 }
  )
  return db
}
const agentEditor = () => screen.getByRole('dialog', { name: 'Edit Anby' })

it('remembers disc filters separately for each slot in the Agent editor', async () => {
  const db = await openAgentEditor()
  act(() => {
    for (const slot of ['5', '6'] as const) {
      addDisc(db, slot, { substats: [] })
      addDisc(db, slot, { rarity: 'A', substats: [] })
    }
  })
  async function open(slot: string) {
    const name = `Choose a Drive Disc for slot ${slot}`
    fireEvent.click(within(agentEditor()).getByRole('button', { name }))
    return within(await screen.findByRole('dialog', { name }))
  }
  const fifth = await open('5')
  fireEvent.click(fifth.getByRole('button', { name: /^A\b/ }))
  expect(fifth.getAllByAltText('Disc Piece Image')).toHaveLength(1)
  fireEvent.click(fifth.getByRole('button', { name: 'Close' }))
  const sixth = await open('6')
  expect(sixth.getAllByAltText('Disc Piece Image')).toHaveLength(2)
  fireEvent.click(sixth.getByRole('button', { name: 'Close' }))
  expect((await open('5')).getAllByAltText('Disc Piece Image')).toHaveLength(1)
})

async function undoFromKeyboard(notice: HTMLElement) {
  const undo = within(notice).getByRole('button', { name: 'Undo' })
  await act(async () => undo.focus())
  expect(document.activeElement).toBe(undo)
  await act(async () => {
    fireEvent.click(undo)
  })
}

it('names who loses gear swapped in the Agent editor, and gives it back from within the dialog', async () => {
  const db = await openAgentEditor()
  fireEvent.click(
    screen.getByRole('button', { name: 'Swap Drive Disc in slot 4' })
  )
  fireEvent.click(await screen.findByRole('button', { name: /Astral Voice/ }))
  expect(db.chars.get('Billy')?.equippedDiscs[4]).toBe('own')
  // The next swap dialog has the focus, so it has to have the message as well.
  fireEvent.click(
    screen.getByRole('button', { name: 'Choose a Drive Disc for slot 5' })
  )
  const next = await screen.findByRole('dialog', {
    name: 'Choose a Drive Disc for slot 5',
  })
  expect(within(next).getByRole('button', { name: 'Undo' })).toBeTruthy()
  fireEvent.click(within(next).getAllByRole('button', { name: 'Close' })[0])
  let notice = await within(agentEditor()).findByRole('alert')
  expect(notice.textContent).toMatch(
    /Astral Voice · Slot 4 · Lv. 0 moved from Billy to Anby\.Billy now has Swing Jazz · Slot 4 · Lv. 0\./
  )
  await undoFromKeyboard(notice)
  expect(db.chars.get('Anby')?.equippedDiscs[4]).toBe('own')
  expect(db.chars.get('Billy')?.equippedDiscs[4]).toBe('theirs')
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Swap Drive Disc in slot 4' })
  )

  fireEvent.click(screen.getByRole('button', { name: 'Choose a W-Engine' }))
  fireEvent.click(await screen.findByText(wengineNames_gen.SteamOven))
  await act(() => vi.dynamicImportSettled())
  notice = await within(agentEditor()).findByRole('alert')
  expect(notice.textContent).toMatch(
    /Steam Oven moved from Billy to Anby\.Billy now has no W-Engine\./
  )
  await undoFromKeyboard(notice)
  expect(db.chars.get('Billy')?.equippedWengine).toBe('engine')
  expect(db.chars.get('Anby')?.equippedWengine).toBe('')
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Choose a W-Engine' })
  )
})

it('keeps one message within the topmost dialog for gear moved from the W-Engine dialogs', async () => {
  const db = await openAgentEditor()
  fireEvent.click(
    screen.getByRole('button', { name: 'Swap Drive Disc in slot 4' })
  )
  fireEvent.click(await screen.findByRole('button', { name: /Astral Voice/ }))
  expect(await within(agentEditor()).findByRole('alert')).toBeTruthy()

  // The dialog stays open after a change of the owner.
  fireEvent.click(screen.getByRole('button', { name: 'Choose a W-Engine' }))
  const swap = await screen.findByRole('dialog', { name: 'Swap W-Engine' })
  fireEvent.mouseDown(
    await within(swap).findByRole('combobox', { name: /^Owner of Steam Oven/ })
  )
  fireEvent.click(await screen.findByRole('option', { name: 'Nicole' }))
  expect(db.chars.get('Nicole')?.equippedWengine).toBe('engine')
  const alerts = () => screen.getAllByRole('alert', { hidden: true })
  expect(alerts()).toHaveLength(1)
  expect(within(swap).getByRole('alert').textContent).toMatch(
    /Steam Oven moved from Billy to Nicole\.Billy now has no W-Engine\./
  )

  fireEvent.click(
    within(swap).getByRole('button', { name: /^Edit Steam Oven/ })
  )
  const owner = await screen.findByRole('combobox', { name: 'W-Engine owner' })
  const editor = owner.closest<HTMLElement>('[role="dialog"]')!
  expect(editor).not.toBe(swap)
  fireEvent.mouseDown(owner)
  fireEvent.click(await screen.findByRole('option', { name: 'Billy' }))
  expect(db.chars.get('Billy')?.equippedWengine).toBe('engine')
  expect(alerts()).toHaveLength(1)
  const notice = within(editor).getByRole('alert')
  expect(notice.textContent).toMatch(/Steam Oven moved from Nicole to Billy\./)
  await undoFromKeyboard(notice)
  expect(db.chars.get('Nicole')?.equippedWengine).toBe('engine')
  expect(editor.contains(document.activeElement)).toBe(true)
})

it('shares the message of the Agent editor with its disc editor, and refuses an outdated Undo', async () => {
  const db = await openAgentEditor()
  const editButton = within(agentEditor()).getByRole('button', {
    name: disc.edit,
  })
  fireEvent.click(editButton)
  await act(() => vi.dynamicImportSettled())
  const editor = await screen.findByRole('dialog', { name: 'Disc Editor' })
  fireEvent.mouseDown(
    within(editor).getByRole('combobox', { name: 'Disc owner' })
  )
  fireEvent.click(await screen.findByRole('option', { name: /^Billy/ }))
  fireEvent.click(within(editor).getByRole('button', { name: 'Save Disc' }))
  const notice = await within(agentEditor()).findByRole('alert')
  expect(notice.textContent).toMatch(
    /moved from Anby to Billy\.Anby now has Astral Voice/
  )
  act(() => {
    db.discs.set('theirs', { location: '' })
  })
  await undoFromKeyboard(notice)
  expect(within(agentEditor()).getByRole('alert').textContent).toBe(
    disc.move.stale
  )
  expect(db.discs.get('own')?.location).toBe('Billy')
  expect(db.discs.get('theirs')?.location).toBe('')
  expect(agentEditor().contains(document.activeElement)).toBe(true)
})
