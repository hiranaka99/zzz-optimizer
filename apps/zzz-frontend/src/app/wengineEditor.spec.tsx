import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import PageWengine from '@genshin-optimizer/zzz/page-wengines'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import common from '../../../../libs/common/localization/assets/locales/en/common.json'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import wengineNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/wengineNames_gen.json'
import disc from '../../../../libs/zzz/localization/assets/locales/en/disc.json'
import page_wengine from '../../../../libs/zzz/localization/assets/locales/en/page_wengine.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'

const i18n = createInstance()
// Whichever test runs first loads the W-Engine page and picker cold, which
// took just over 5s on a shared CI worker; later tests take about 1.5s.
vi.setConfig({ testTimeout: 20_000 })
beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    resources: {
      en: { common, charNames_gen, disc, page_wengine, ui, wengineNames_gen },
    },
  })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
})
afterAll(() => {
  vi.unstubAllGlobals()
  vi.resetConfig()
})

function renderInventory(database: ZzzDatabase) {
  return render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <DatabaseContext.Provider
          value={{ database, databases: [database], setDatabase: () => {} }}
        >
          <PageWengine />
        </DatabaseContext.Provider>
      </ThemeProvider>
    </I18nextProvider>
  )
}

async function startAdd() {
  const add = screen.getByRole('button', { name: 'Add W-Engine' })
  await act(async () => add.focus())
  fireEvent.click(add)
  const picker = await screen.findByRole(
    'dialog',
    { name: page_wengine.selectWengine },
    { timeout: 5000 }
  )
  fireEvent.click(within(picker).getByText(wengineNames_gen.TheVault))
  return screen.findByRole('dialog')
}

async function addVault() {
  const editor = await startAdd()
  await act(async () => {
    fireEvent.click(
      within(editor).getByRole('button', { name: 'Add W-Engine' })
    )
  })
}

it('keeps the filtered view and saved copy when the player dismisses a hidden addition', async () => {
  const storage = createTestSandboxStorage()
  const db = new ZzzDatabase(1, storage)
  db.wengines.new(initialWengine('LunarPleniluna'))
  db.displayWengine.set({ sortType: 'name', ascending: true, rarity: ['B'] })
  const original = db.displayWengine.get()
  renderInventory(db)
  const search = screen.getByRole<HTMLInputElement>('textbox', {
    name: page_wengine.wengineName,
  })
  fireEvent.change(search, { target: { value: 'Lunar' } })
  await addVault()
  expect(screen.getByText(`Added ${wengineNames_gen.TheVault}.`)).toBeTruthy()
  expect(
    screen.getByRole('button', { name: 'Show added W-Engine' }).tabIndex
  ).toBe(0)
  expect(screen.getByRole('status').textContent).toBe('1 of 2 W-Engines')
  expect(search.value).toBe('Lunar')
  expect(db.displayWengine.get()).toEqual(original)
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss addition' }))
  expect(screen.queryByText(/^Added /)).toBeNull()
  expect(screen.queryByText(wengineNames_gen.TheVault)).toBeNull()
  expect(screen.getByText(wengineNames_gen.LunarPleniluna)).toBeTruthy()
  expect(search.value).toBe('Lunar')
  const saved = new ZzzDatabase(1, storage)
  expect(saved.displayWengine.get()).toEqual(original)
  expect(saved.wengines.values).toMatchObject([
    { key: 'LunarPleniluna' },
    { key: 'TheVault' },
  ])
})

it('drops hidden addition feedback when a different copy reuses the ID', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  db.displayWengine.set({ showInventory: false })
  renderInventory(db)
  await addVault()
  expect(
    screen.getByRole('button', { name: 'Show added W-Engine' })
  ).toBeTruthy()
  act(() => {
    const [id] = db.wengines.keys
    db.wengines.remove(id)
    expect(db.wengines.new(initialWengine('WeepingCradle'))).toBe(id)
  })
  expect(screen.queryByText(/^Added /)).toBeNull()
})

it('reveals from zero matches by clearing the conflicting query and widening only excluded filters', async () => {
  const storage = createTestSandboxStorage()
  const db = new ZzzDatabase(1, storage)
  db.displayWengine.set({
    specialty: ['attack'],
    rarity: ['B'],
    locked: ['unlocked'],
    showInventory: false,
    showEquipped: false,
    locations: ['Nicole'],
  })
  renderInventory(db)
  const search = screen.getByRole<HTMLInputElement>('textbox', {
    name: page_wengine.wengineName,
  })
  fireEvent.change(search, { target: { value: 'Lunar' } })
  await addVault()
  expect(screen.getByText(page_wengine.inventory.noMatches)).toBeTruthy()
  expect(search.value).toBe('Lunar')
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Show added W-Engine' }))
  })
  expect(search.value).toBe('')
  expect(document.activeElement).toBe(screen.getByRole('listitem'))
  expect(screen.getByText(wengineNames_gen.TheVault)).toBeTruthy()
  // The Vault's specialty and rank come from stats/Data/Wengine/TheVault.json.
  expect(new ZzzDatabase(1, storage).displayWengine.get()).toMatchObject({
    specialty: ['attack', 'support'],
    rarity: ['B', 'A'],
    locked: ['unlocked'],
    showInventory: true,
    showEquipped: false,
    locations: ['Nicole'],
  })
})

it('reveals the exact new copy beyond the mounted rows and keeps matching restrictions', async () => {
  const storage = createTestSandboxStorage()
  const db = new ZzzDatabase(1, storage)
  for (let i = 0; i < 40; i++)
    db.wengines.new({ ...initialWengine('TheVault'), lock: true })
  db.displayWengine.set({
    sortType: 'name',
    ascending: true,
    locked: ['locked'],
    showEquipped: false,
  })
  renderInventory(db)
  const search = screen.getByRole<HTMLInputElement>('textbox', {
    name: page_wengine.wengineName,
  })
  fireEvent.change(search, { target: { value: ' Vault ' } })
  await addVault()
  expect(screen.getByRole('status').textContent).toBe('40 of 41 W-Engines')
  const show = screen.getByRole('button', { name: 'Show added W-Engine' })
  await act(async () => show.focus())
  fireEvent.click(show)
  expect(search.value).toBe(' Vault ')
  expect(screen.getByRole('status').textContent).toBe('41 W-Engines')
  const target = document.activeElement!.closest('li')!
  expect(target?.getAttribute('aria-posinset')).toBe('41')
  expect(
    within(target).getByRole('button', {
      name: /^Lock The Vault,/,
      pressed: false,
    })
  ).toBeTruthy()
  const saved = new ZzzDatabase(1, storage)
  expect(saved.displayWengine.get()).toMatchObject({
    sortType: 'name',
    ascending: true,
    showEquipped: false,
  })
  expect(saved.wengines.values).toHaveLength(41)
})

it('offers to reveal an offscreen match among identical copies without moving first', async () => {
  const storage = createTestSandboxStorage()
  const db = new ZzzDatabase(1, storage)
  const originals = Array.from({ length: 40 }, () =>
    db.wengines.new(initialWengine('TheVault'))
  )
  renderInventory(db)
  await addVault()
  expect(screen.getByRole('status').textContent).toBe('41 W-Engines')
  expect(
    screen.getAllByRole('listitem').at(-1)?.getAttribute('aria-posinset')
  ).not.toBe('41')
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Show added W-Engine' }))
  })
  const focused = document.activeElement!.closest('li')!
  fireEvent.click(
    within(focused).getByRole('button', { name: /^Lock The Vault,/ })
  )
  const saved = new ZzzDatabase(1, storage)
  expect(saved.wengines.values.filter((copy) => copy.lock)).toHaveLength(1)
  expect(originals.every((id) => saved.wengines.get(id)?.lock === false)).toBe(
    true
  )
})

it('creates one copy only when Add W-Engine is confirmed', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  renderInventory(db)
  const editor = await startAdd()
  expect(db.wengines.values).toHaveLength(0)
  fireEvent.click(within(editor).getByRole('button', { name: 'Lock W-Engine' }))
  const owner = within(editor).getByRole('combobox', {
    name: 'W-Engine owner',
  })
  act(() => owner.focus())
  fireEvent.change(owner, { target: { value: charNames_gen.Nicole } })
  fireEvent.keyDown(owner, { key: 'ArrowDown' })
  fireEvent.keyDown(owner, { key: 'Enter' })
  expect(db.wengines.values).toHaveLength(0)
  expect(db.chars.get('Nicole')?.equippedWengine).toBeFalsy()
  await act(async () => {
    fireEvent.click(
      within(editor).getByRole('button', { name: 'Add W-Engine' })
    )
  })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(db.wengines.values).toMatchObject([
    { key: 'TheVault', lock: true, location: 'Nicole' },
  ])
  expect(db.chars.get('Nicole')?.equippedWengine).toBe(db.wengines.values[0].id)
  expect(screen.getByText(wengineNames_gen.TheVault)).toBeTruthy()
  expect(
    screen
      .getByText(`Added ${wengineNames_gen.TheVault}.`)
      .closest('[aria-live="polite"]')
  ).toBeTruthy()
  expect(
    screen.queryByRole('button', { name: 'Show added W-Engine' })
  ).toBeNull()
})

it('names drawer chips and returns focus to search after keyboard removal', () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  db.displayWengine.set({
    locked: ['locked'],
    rarity: ['B'],
    showInventory: false,
    showEquipped: false,
    locations: ['Nicole'],
  })
  renderInventory(db)
  const search = screen.getByRole('textbox', {
    name: page_wengine.wengineName,
  })
  for (const [label, key] of [
    ['Locked only', 'Enter'],
    ['Rarity B', ' '],
    ['Unequipped hidden', 'Enter'],
    ['Equipped by Nicole', ' '],
  ]) {
    const name = `Remove filter for ${label}`
    const chip = screen.getByRole('button', { name })
    act(() => chip.focus())
    fireEvent.keyDown(chip, { key })
    fireEvent.keyUp(chip, { key })
    expect(screen.queryByRole('button', { name })).toBeNull()
    expect(document.activeElement).toBe(search)
  }
  act(() => {
    db.displayWengine.set({ showEquipped: false })
  })
  fireEvent.click(
    screen.getByRole('button', { name: 'Remove filter for Equipped hidden' })
  )
  expect(db.displayWengine.get().showEquipped).toBe(true)
})

it('returns focus to search after unlocking the last locked result', () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  db.wengines.new({ ...initialWengine('TheVault'), lock: true })
  db.displayWengine.set({ locked: ['locked'] })
  renderInventory(db)
  const lock = screen.getByRole('button', {
    name: /^Lock The Vault,/,
    pressed: true,
  })
  act(() => lock.focus())
  fireEvent.click(lock)
  expect(screen.getByText(page_wengine.inventory.noMatches)).toBeTruthy()
  expect(document.activeElement).toBe(
    screen.getByRole('textbox', { name: page_wengine.wengineName })
  )
})

it('previews the equipped W-Engine returning to inventory and undoes the inline replacement', () => {
  const storage = createTestSandboxStorage()
  const db = new ZzzDatabase(1, storage)
  const spare = db.wengines.new(initialWengine('TheVault'))
  const equipped = db.wengines.new({
    ...initialWengine('LunarPleniluna'),
    location: 'Nicole',
  })
  db.displayWengine.set({ showEquipped: false })
  renderInventory(db)
  const picker = () => screen.getByRole('combobox', { name: /The Vault/ })
  act(() => picker().focus())
  fireEvent.change(picker(), { target: { value: charNames_gen.Nicole } })
  expect(
    screen.getByRole('option', {
      name: /Nicole.*\[Lunar\] Pleniluna.*to Inventory/,
    })
  ).toBeTruthy()
  expect(db.chars.get('Nicole')?.equippedWengine).toBe(equipped)
  fireEvent.keyDown(picker(), { key: 'Enter' })
  expect(document.activeElement).toBe(
    screen.getByRole('textbox', { name: page_wengine.wengineName })
  )
  expect(db.chars.get('Nicole')?.equippedWengine).toBe(spare)
  expect(db.wengines.get(equipped)?.location).toBe('')
  expect(screen.getByRole('alert').textContent).toMatch(
    /The Vault moved to Nicole\.\[Lunar\] Pleniluna moved to Inventory\./
  )
  fireEvent.click(screen.getByRole('button', { name: /^Lock \[Lunar\]/ }))
  expect(
    screen
      .getByRole('button', { name: 'Undo' })
      .getAttribute('aria-keyshortcuts')
  ).toBe('Alt+U')
  fireEvent.keyDown(screen.getByRole('textbox'), {
    altKey: true,
    code: 'KeyU',
    key: 'u',
  })
  const saved = new ZzzDatabase(1, storage)
  expect(saved.chars.get('Nicole')?.equippedWengine).toBe(equipped)
  expect(saved.wengines.get(spare)?.location).toBe('')
  expect(saved.wengines.get(equipped)).toMatchObject({
    location: 'Nicole',
    lock: true,
  })
})

it('keeps an earlier move and a hidden addition together until the player acts', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  const id = db.wengines.new(initialWengine('LunarPleniluna'))
  renderInventory(db)
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'lunar' } })
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /Pleniluna/ }))
  fireEvent.click(screen.getByRole('option', { name: charNames_gen.Nicole }))
  await addVault()
  const feedback = within(
    screen
      .getByText('Added The Vault.')
      .closest<HTMLElement>('[aria-live="polite"]')!
  )
  expect(feedback.getByText(/Pleniluna moved to Nicole/)).toBeTruthy()
  fireEvent.click(feedback.getByRole('button', { name: 'Undo move' }))
  expect(db.wengines.get(id)?.location).toBe('')
  expect(feedback.getByText(page_wengine.move.undone)).toBeTruthy()
  await act(async () => {
    fireEvent.click(
      feedback.getByRole('button', { name: 'Show added W-Engine' })
    )
  })
  expect(document.activeElement?.textContent).toContain('The Vault')
})

it('keeps Undo available in the inventory after reopening and closing the editor', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  const id = db.wengines.new(initialWengine('TheVault'))
  renderInventory(db)
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /The Vault/ }))
  fireEvent.click(screen.getByRole('option', { name: charNames_gen.Nicole }))
  expect(db.chars.get('Nicole')?.equippedWengine).toBe(id)
  const editor = within(await startEdit())
  expect(
    screen.queryByRole('button', { name: 'Undo', hidden: true })
  ).toBeNull()
  fireEvent.click(editor.getByRole('button', { name: 'Lock W-Engine' }))
  fireEvent.click(editor.getByRole('button', { name: 'Save' }))
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(db.wengines.get(id)).toMatchObject({ location: '', lock: true })
  expect(db.chars.get('Nicole')?.equippedWengine).toBe('')
})

it.each(['Anby', 'Nicole'] as const)(
  'leaves a later assignment to %s untouched when Undo would overwrite it',
  (owner) => {
    const storage = createTestSandboxStorage()
    const db = new ZzzDatabase(1, storage)
    const moved = db.wengines.new({
      ...initialWengine('TheVault'),
      location: 'Anby',
    })
    const other = db.wengines.new(initialWengine('LunarPleniluna'))
    renderInventory(db)
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /The Vault/ }))
    fireEvent.click(screen.getByRole('option', { name: charNames_gen.Nicole }))
    expect(db.chars.get('Nicole')?.equippedWengine).toBe(moved)
    expect(db.chars.get('Anby')?.equippedWengine).toBe('')
    expect(screen.getByRole('alert').textContent).toMatch(
      /The Vault moved from Anby to Nicole\.Anby now has no W-Engine\./
    )
    act(() => {
      db.wengines.set(other, { location: owner })
    })
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByRole('alert').textContent).toMatch(
      /Equipment changed again/
    )
    const saved = new ZzzDatabase(1, storage)
    expect(saved.chars.get(owner)?.equippedWengine).toBe(other)
    expect(saved.wengines.get(moved)?.location).toBe(
      owner === 'Anby' ? 'Nicole' : ''
    )
  }
)

it.each(['moved', 'displaced'])(
  'retires Undo when the %s copy is deleted and its ID reused',
  (deleted) => {
    const storage = createTestSandboxStorage()
    const db = new ZzzDatabase(1, storage)
    if (deleted === 'displaced') db.wengines.new(initialWengine('TheVault'))
    const id = db.wengines.new({
      ...initialWengine('LunarPleniluna'),
      location: 'Nicole',
    })
    renderInventory(db)
    if (deleted === 'moved') {
      fireEvent.mouseDown(screen.getByRole('combobox'))
      fireEvent.click(screen.getByRole('option', { name: /Inventory/ }))
    } else {
      fireEvent.mouseDown(screen.getByRole('combobox', { name: /The Vault/ }))
      fireEvent.click(
        screen.getByRole('option', { name: /Nicole.*to Inventory/ })
      )
    }
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy()
    act(() => {
      db.wengines.remove(id)
      expect(db.wengines.new(initialWengine('WeepingCradle'))).toBe(id)
    })
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
    expect(new ZzzDatabase(1, storage).wengines.get(id)?.location).toBe('')
  }
)

it('does not pull a displaced W-Engine back from its new owner', () => {
  const storage = createTestSandboxStorage()
  const db = new ZzzDatabase(1, storage)
  const spare = db.wengines.new(initialWengine('TheVault'))
  const equipped = db.wengines.new({
    ...initialWengine('LunarPleniluna'),
    location: 'Nicole',
  })
  renderInventory(db)
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /The Vault/ }))
  fireEvent.click(screen.getByRole('option', { name: /Nicole.*to Inventory/ }))
  act(() => {
    db.wengines.set(equipped, { location: 'Anby' })
  })
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(screen.getByRole('alert').textContent).toMatch(
    /Equipment changed again/
  )
  const saved = new ZzzDatabase(1, storage)
  expect(saved.chars.get('Anby')?.equippedWengine).toBe(equipped)
  expect(saved.chars.get('Nicole')?.equippedWengine).toBe(spare)
})

async function startEdit(name: string | RegExp = /^Edit The Vault,/) {
  const edit = screen.getByRole('button', { name })
  await act(async () => edit.focus())
  fireEvent.click(edit)
  return screen.findByRole(
    'dialog',
    { name: 'Edit W-Engine' },
    { timeout: 5000 }
  )
}

it('keeps the same inventory filters while opening and closing an editor', async () => {
  const storage = createTestSandboxStorage()
  const db = new ZzzDatabase(1, storage)
  db.wengines.new(initialWengine('TheVault'))
  renderInventory(db)
  const filters = db.displayWengine.get()
  const editor = within(await startEdit())
  expect(db.displayWengine.get()).toBe(filters)
  expect(storage.get('zzz_display_wengine')).not.toHaveProperty('editWengineId')
  fireEvent.click(editor.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(db.displayWengine.get()).toBe(filters)
})

it('offers to reveal a renamed copy hidden by the current search', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  db.wengines.new(initialWengine('TheVault'))
  renderInventory(db)
  const search = screen.getByRole<HTMLInputElement>('textbox', {
    name: page_wengine.wengineName,
  })
  fireEvent.change(search, { target: { value: 'vault' } })
  const editor = within(await startEdit())
  fireEvent.click(
    editor.getByRole('button', { name: wengineNames_gen.TheVault })
  )
  fireEvent.click(await screen.findByText(wengineNames_gen.WeepingCradle))
  expect(editor.getByText(/replace The Vault with Weeping Cradle/)).toBeTruthy()
  fireEvent.click(editor.getByRole('button', { name: 'Save' }))
  expect(document.activeElement).toBe(search)
  expect(search.value).toBe('vault')
  expect(screen.getByText('Saved Weeping Cradle.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Show edited W-Engine' }))
  expect(search.value).toBe('')
  expect(document.activeElement).toBe(screen.getByRole('listitem'))
  expect(screen.getByText(wengineNames_gen.WeepingCradle)).toBeTruthy()
})

it('distinguishes copies at the same level with different caps before deleting', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  // Both caps at this level come from consts/src/common.ts milestoneLevels.
  const copy = { ...initialWengine('TheVault'), level: 10 }
  db.wengines.new({ ...copy, modification: 0 })
  db.wengines.new({ ...copy, modification: 1 })
  renderInventory(db)
  const confirm = watchConfirm()
  expect(screen.getByText('Lv.10/10')).toBeTruthy()
  expect(screen.getByText('Lv.10/20')).toBeTruthy()
  expect(
    screen.getByRole('button', { name: /^Lock The Vault, Level 10\/20,/ })
  ).toBeTruthy()
  const editor = await startEdit(/^Edit The Vault, Level 10\/20,/)
  fireEvent.click(
    within(editor).getByRole('button', { name: 'Delete W-Engine' })
  )
  expect(confirm).toHaveBeenCalledWith(
    expect.stringContaining('The Vault (Level 10/20, Phase 1)')
  )
})

it('keeps the saved promotion when tabbing through an unchanged level', async () => {
  const storage = createTestSandboxStorage()
  const db = new ZzzDatabase(1, storage)
  // Both 10/10 and 10/20 are valid in consts/src/common.ts milestoneLevels.
  const id = db.wengines.new({
    ...initialWengine('TheVault'),
    level: 10,
    modification: 1,
  })
  renderInventory(db)
  const confirm = watchConfirm()
  const tabPastLevel = async () => {
    const editor = within(await startEdit())
    const level = editor.getByRole('spinbutton', { name: 'Level' })
    act(() => level.focus())
    act(() => level.blur())
    return editor
  }
  const editor = await tabPastLevel()
  fireEvent.click(editor.getByRole('button', { name: 'Cancel' }))
  expect(confirm).not.toHaveBeenCalled()
  const reopened = await tabPastLevel()
  fireEvent.click(reopened.getByRole('button', { name: 'Save' }))
  expect(new ZzzDatabase(1, storage).wengines.get(id)?.modification).toBe(1)
})

it('names the current level cap and lets the player switch promotions explicitly', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  db.wengines.new(initialWengine('TheVault'))
  renderInventory(db)
  const editor = within(await startEdit())
  expect(
    editor.getByRole<HTMLButtonElement>('button', { name: 'Level cap 60' })
      .disabled
  ).toBe(true)
  fireEvent.change(editor.getByRole('spinbutton'), { target: { value: '10' } })
  fireEvent.click(
    editor.getByRole('button', { name: 'Change level cap, currently 10' })
  )
  expect(
    editor.getByRole('button', { name: 'Change level cap, currently 20' })
  ).toBeTruthy()
})

it('explains invalid levels and keeps Save disabled until the draft is corrected', async () => {
  const storage = createTestSandboxStorage()
  const db = new ZzzDatabase(1, storage)
  const id = db.wengines.new(initialWengine('TheVault'))
  renderInventory(db)
  const editor = within(await startEdit())
  const level = editor.getByRole<HTMLInputElement>('spinbutton', {
    name: 'Level',
  })
  const save = editor.getByRole<HTMLButtonElement>('button', { name: 'Save' })
  for (const value of ['0', '61', '12.5', '']) {
    fireEvent.change(level, { target: { value } })
    fireEvent.blur(level)
    expect(level.value).toBe(value)
    expect(level.getAttribute('aria-invalid')).toBe('true')
    expect(editor.getByText('Enter a whole number from 1 to 60.')).toBeTruthy()
    expect(save.disabled).toBe(true)
  }
  fireEvent.change(level, { target: { value: '12' } })
  expect(save.disabled).toBe(false)
  fireEvent.click(save)
  expect(new ZzzDatabase(1, storage).wengines.get(id)?.level).toBe(12)
})

it('saves edits to the same copy and reopens with the saved level, phase, lock and owner', async () => {
  const storage = createTestSandboxStorage()
  const db = new ZzzDatabase(1, storage)
  const id = db.wengines.new(initialWengine('TheVault'))
  const original = db.wengines.get(id)
  const view = renderInventory(db)
  const editor = within(await startEdit())
  const level = editor.getByRole('spinbutton', { name: 'Level' })
  fireEvent.change(level, { target: { value: '12' } })
  fireEvent.blur(level)
  expect(db.wengines.get(id)).toEqual(original)
  fireEvent.click(editor.getByRole('button', { name: 'Phase 1' }))
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Phase 2' }))
  fireEvent.click(
    editor.getByRole('button', { name: 'Lock W-Engine', pressed: false })
  )
  fireEvent.mouseDown(editor.getByRole('combobox', { name: 'W-Engine owner' }))
  fireEvent.click(
    await screen.findByRole('option', { name: charNames_gen.Nicole })
  )
  expect(db.wengines.get(id)).toEqual(original)
  expect(db.chars.get('Nicole')?.equippedWengine).toBeFalsy()
  fireEvent.click(editor.getByRole('button', { name: 'Save' }))
  expect(db.wengines.values).toMatchObject([
    { id, level: 12, phase: 2, lock: true, location: 'Nicole' },
  ])
  expect(db.chars.get('Nicole')?.equippedWengine).toBe(id)
  view.unmount()
  renderInventory(new ZzzDatabase(1, storage))
  const reopened = within(await startEdit())
  expect(reopened.getByDisplayValue('12')).toBeTruthy()
  expect(reopened.getByRole('button', { name: 'Phase 2' })).toBeTruthy()
  expect(
    reopened.getByRole('button', { name: 'Lock W-Engine', pressed: true })
  ).toBeTruthy()
  expect(reopened.getByDisplayValue(charNames_gen.Nicole)).toBeTruthy()
})

it('previews a swap and undoes both assignments after Save without losing the edited level', async () => {
  const storage = createTestSandboxStorage()
  const db = new ZzzDatabase(1, storage)
  const source = db.wengines.new({
    ...initialWengine('TheVault'),
    location: 'Anby',
  })
  const target = db.wengines.new({
    ...initialWengine('LunarPleniluna'),
    location: 'Nicole',
  })
  renderInventory(db)
  const editor = within(await startEdit())
  const level = editor.getByRole('spinbutton', { name: 'Level' })
  fireEvent.change(level, { target: { value: '12' } })
  fireEvent.blur(level)
  fireEvent.mouseDown(editor.getByRole('combobox', { name: 'W-Engine owner' }))
  fireEvent.click(
    screen.getByRole('option', {
      name: /Nicole.*\[Lunar\] Pleniluna.*to Anby/,
    })
  )
  expect(db.chars.get('Anby')?.equippedWengine).toBe(source)
  expect(db.chars.get('Nicole')?.equippedWengine).toBe(target)
  fireEvent.click(editor.getByRole('button', { name: 'Save' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(db.chars.get('Anby')?.equippedWengine).toBe(target)
  expect(db.chars.get('Nicole')?.equippedWengine).toBe(source)
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  const saved = new ZzzDatabase(1, storage)
  expect(saved.wengines.get(source)).toMatchObject({
    location: 'Anby',
    level: 12,
  })
  expect(saved.wengines.get(target)?.location).toBe('Nicole')
  expect(saved.chars.get('Anby')?.equippedWengine).toBe(source)
  expect(saved.chars.get('Nicole')?.equippedWengine).toBe(target)
})

function watchConfirm() {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  onTestFinished(() => {
    confirm.mockRestore()
  })
  return confirm
}

it('confirms the saved copy, keeps the draft on cancel and deletes only that copy on approval', async () => {
  const storage = createTestSandboxStorage()
  const db = new ZzzDatabase(1, storage)
  const other = db.wengines.new(initialWengine('TheVault'))
  const id = db.wengines.new({
    ...initialWengine('TheVault'),
    level: 12,
    modification: 1,
    phase: 2,
  })
  const original = db.wengines.values
  const survivor = db.wengines.get(other)
  const view = renderInventory(db)
  const confirm = watchConfirm()
  const editor = within(await startEdit('Edit The Vault, Level 12, Phase 2'))
  fireEvent.click(
    editor.getByRole('button', { name: wengineNames_gen.TheVault })
  )
  fireEvent.click(await screen.findByText(wengineNames_gen.WeepingCradle))
  const level = editor.getByRole('spinbutton', { name: 'Level' })
  fireEvent.change(level, { target: { value: '18' } })
  fireEvent.blur(level)
  fireEvent.click(editor.getByRole('button', { name: 'Phase 2' }))
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Phase 3' }))

  const remove = editor.getByRole('button', { name: 'Delete W-Engine' })
  fireEvent.click(remove)
  expect(confirm).toHaveBeenCalledWith(
    'Delete The Vault (Level 12, Phase 2)?\n\nThis cannot be undone.'
  )
  expect(db.wengines.values).toEqual(original)
  expect(
    editor.getByRole('button', { name: wengineNames_gen.WeepingCradle })
  ).toBeTruthy()
  expect(editor.getByDisplayValue('18')).toBeTruthy()
  expect(editor.getByRole('button', { name: 'Phase 3' })).toBeTruthy()

  confirm.mockReturnValue(true)
  fireEvent.click(remove)
  expect(confirm).toHaveBeenCalledTimes(2)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(
    screen.getByRole('textbox', { name: page_wengine.wengineName })
  )
  view.unmount()
  const reopened = new ZzzDatabase(1, storage)
  expect(reopened.wengines.get(id)).toBeUndefined()
  expect(reopened.wengines.values).toEqual([survivor])
  renderInventory(reopened)
  expect(
    screen.getByRole('button', { name: 'Edit The Vault, Level 60, Phase 1' })
  ).toBeTruthy()
})

it.each([
  {
    lock: true,
    location: '',
    reason: 'The saved copy is locked. Unlock it and save before deleting.',
  },
  {
    lock: false,
    location: 'Nicole',
    reason:
      'The saved copy is equipped. Move it to Inventory and save before deleting.',
  },
  {
    lock: true,
    location: 'Nicole',
    reason:
      'The saved copy is locked and equipped. Unlock it, move it to Inventory and save before deleting.',
  },
] as const)(
  'protects the saved copy until changes are saved (lock=$lock, owner=$location)',
  async ({ lock, location, reason }) => {
    const storage = createTestSandboxStorage()
    const db = new ZzzDatabase(1, storage)
    const id = db.wengines.new({
      ...initialWengine('TheVault'),
      lock,
      location,
    })
    const view = renderInventory(db)
    const editor = within(await startEdit())
    const name = 'Delete W-Engine'
    function expectProtected() {
      expect(editor.getByText(reason)).toBeTruthy()
      const remove = editor.getByRole<HTMLButtonElement>('button', {
        name,
        description: reason,
      })
      expect(remove.disabled).toBe(true)
    }
    expectProtected()
    if (lock) {
      fireEvent.click(
        editor.getByRole('button', { name: 'Lock W-Engine', pressed: true })
      )
      expectProtected()
    }
    if (location) {
      fireEvent.mouseDown(
        editor.getByRole('combobox', { name: 'W-Engine owner' })
      )
      fireEvent.click(
        await screen.findByRole('option', { name: common.inventory })
      )
      expectProtected()
    }
    expect(db.wengines.get(id)).toMatchObject({ lock, location })
    fireEvent.click(editor.getByRole('button', { name: 'Save' }))
    view.unmount()
    const reopened = new ZzzDatabase(1, storage)
    expect(reopened.wengines.get(id)).toMatchObject({
      lock: false,
      location: '',
    })
    renderInventory(reopened)
    const saved = within(await startEdit())
    expect(saved.queryByText(reason)).toBeNull()
    expect(
      saved.getByRole<HTMLButtonElement>('button', { name }).disabled
    ).toBe(false)
  }
)

it('keeps a declined Add draft and closes it without a prompt once changes are reversed', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  renderInventory(db)
  const confirm = watchConfirm()
  const editor = await startAdd()
  const lock = within(editor).getByRole('button', {
    name: 'Lock W-Engine',
    pressed: false,
  })
  fireEvent.click(lock)
  fireEvent.keyDown(lock, { key: 'Escape' })
  expect(confirm).toHaveBeenCalledOnce()
  expect(
    within(editor).getByRole('button', {
      name: 'Lock W-Engine',
      pressed: true,
    })
  ).toBeTruthy()
  fireEvent.click(lock)
  await act(async () => {
    fireEvent.click(within(editor).getByRole('button', { name: 'Cancel' }))
  })
  expect(confirm).toHaveBeenCalledOnce()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(db.wengines.values).toHaveLength(0)
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Add W-Engine' })
  )
})

it('labels the editor and its controls and shows the secondary stat alongside its value', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  db.wengines.set('owned', initialWengine('TheVault'))
  renderInventory(db)
  const confirm = watchConfirm()
  const editor = await startEdit()
  expect(screen.getByRole('dialog', { name: 'Edit W-Engine' })).toBe(editor)
  expect(
    within(editor).getByRole('button', { name: 'Select level' })
  ).toBeTruthy()
  expect(
    within(editor).getByRole('button', { name: 'Delete W-Engine' })
  ).toBeTruthy()
  // The Vault's secondary stat is enerRegen_ in stats/Data/Wengine/TheVault.json.
  expect(within(editor).getByText('Energy Regen')).toBeTruthy()
  expect(within(editor).getByText(/^\d+(\.\d+)?%$/)).toBeTruthy()
  fireEvent.click(
    within(editor).getByRole('button', { name: 'Close W-Engine editor' })
  )
  expect(confirm).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: /^Edit The Vault,/ })
  )
})

it('confirms Escape before a typed level has lost focus', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  db.wengines.set('owned', initialWengine('TheVault'))
  renderInventory(db)
  const confirm = watchConfirm()
  const editor = await startEdit()
  const level = within(editor).getByRole<HTMLInputElement>('spinbutton', {
    name: 'Level',
  })
  act(() => level.focus())
  fireEvent.change(level, { target: { value: '12' } })
  fireEvent.keyDown(level, { key: 'Escape' })
  expect(confirm).toHaveBeenCalledWith(page_wengine.editor.discard)
  expect(screen.getByRole('dialog')).toBe(editor)
  expect(level.value).toBe('12')
  confirm.mockReturnValue(true)
  fireEvent.keyDown(level, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(db.wengines.get('owned')?.level).toBe(initialWengine('TheVault').level)
})

it('preserves the equipped copy through Cancel, Close and backdrop dismissal of an Add draft', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  db.wengines.set('equipped', {
    ...initialWengine('LunarPleniluna'),
    location: 'Nicole',
  })
  renderInventory(db)
  const confirm = watchConfirm()
  const editor = await startAdd()
  const owner = within(editor).getByRole<HTMLInputElement>('combobox', {
    name: 'W-Engine owner',
  })
  fireEvent.mouseDown(owner)
  fireEvent.click(
    await screen.findByRole('option', {
      name: /Nicole.*\[Lunar\] Pleniluna.*to Inventory/,
    })
  )
  for (const name of ['Cancel', 'Close W-Engine editor']) {
    fireEvent.click(within(editor).getByRole('button', { name }))
    expect(confirm).toHaveBeenCalledWith(page_wengine.editor.discard)
    expect(screen.getByRole('dialog')).toBe(editor)
    expect(owner.value).toBe(charNames_gen.Nicole)
    expect(db.chars.get('Nicole')?.equippedWengine).toBe('equipped')
    confirm.mockClear()
  }
  confirm.mockReturnValue(true)
  const backdrop = editor
    .closest('[role="presentation"]')!
    .querySelector('[aria-hidden="true"]')!
  await act(async () => {
    fireEvent.click(backdrop)
  })
  expect(confirm).toHaveBeenCalledWith(page_wengine.editor.discard)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(db.wengines.values).toMatchObject([
    { id: 'equipped', location: 'Nicole' },
  ])
  expect(db.chars.get('Nicole')?.equippedWengine).toBe('equipped')
})

it('undoes equipping a newly added copy but keeps it in inventory', async () => {
  const storage = createTestSandboxStorage()
  const db = new ZzzDatabase(1, storage)
  const equipped = db.wengines.new({
    ...initialWengine('LunarPleniluna'),
    location: 'Nicole',
  })
  db.displayWengine.set({ showEquipped: false })
  renderInventory(db)
  const editor = within(await startAdd())
  fireEvent.mouseDown(editor.getByRole('combobox', { name: 'W-Engine owner' }))
  fireEvent.click(screen.getByRole('option', { name: /Nicole.*to Inventory/ }))
  await act(async () => {
    fireEvent.click(editor.getByRole('button', { name: 'Add W-Engine' }))
  })
  expect(screen.queryByRole('dialog')).toBeNull()
  const added = db.chars.get('Nicole')?.equippedWengine
  expect(db.wengines.get(added)?.key).toBe('TheVault')
  expect(db.wengines.get(equipped)?.location).toBe('')
  const notice = screen
    .getByText('Added The Vault.')
    .closest<HTMLElement>('[aria-live="polite"]')!
  expect(notice.textContent).toMatch(
    /Assigned to Nicole\.\[Lunar\] Pleniluna moved to Inventory\./
  )
  expect(within(notice).getByRole('button', { name: 'Undo' })).toBeTruthy()
  await act(async () =>
    fireEvent.click(
      within(notice).getByRole('button', { name: 'Show added W-Engine' })
    )
  )
  expect(document.activeElement?.closest('li')?.textContent).toContain(
    'The Vault'
  )
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  const saved = new ZzzDatabase(1, storage)
  expect(saved.wengines.get(added)).toMatchObject({
    key: 'TheVault',
    location: '',
  })
  expect(saved.chars.get('Nicole')?.equippedWengine).toBe(equipped)
})

it('closes a pristine Add draft on Escape without saving or asking to discard', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  renderInventory(db)
  const confirm = watchConfirm()
  const editor = await startAdd()
  expect(screen.getByRole('dialog', { name: 'Add W-Engine' })).toBe(editor)
  expect(
    within(editor).queryByRole('button', { name: 'Delete W-Engine' })
  ).toBeNull()
  await act(async () => {
    fireEvent.keyDown(editor, { key: 'Escape' })
  })
  expect(confirm).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(db.wengines.values).toHaveLength(0)
  expect(screen.queryByText(/^Added /)).toBeNull()
  expect(
    screen.queryByRole('button', { name: 'Show added W-Engine' })
  ).toBeNull()
})

it('treats a restored level as pristine even before the field loses focus', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  db.wengines.set('owned', initialWengine('TheVault'))
  renderInventory(db)
  const confirm = watchConfirm()
  const editor = await startEdit()
  const level = within(editor).getByRole<HTMLInputElement>('spinbutton', {
    name: 'Level',
  })
  const original = level.value
  act(() => level.focus())
  fireEvent.change(level, { target: { value: '12' } })
  fireEvent.keyDown(level, { key: 'Enter' })
  fireEvent.change(level, { target: { value: original } })
  fireEvent.keyDown(level, { key: 'Escape' })
  expect(confirm).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('returns focus to an edited W-Engine without scrolling to its new place', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  db.wengines.set('high', {
    ...initialWengine('TheBrimstone'),
    level: 50,
    modification: 4,
  })
  db.wengines.set('mid', {
    ...initialWengine('StarlightEngine'),
    level: 30,
    modification: 2,
  })
  db.wengines.set('low', {
    ...initialWengine('TheVault'),
    level: 1,
    modification: 0,
  })
  renderInventory(db)
  const edit = screen.getByRole('button', { name: /^Edit The Vault,/ })
  await act(async () => edit.focus())
  fireEvent.click(edit)
  const editor = within(
    await screen.findByRole(
      'dialog',
      { name: 'Edit W-Engine' },
      { timeout: 5000 }
    )
  )
  const level = editor.getByRole('spinbutton', { name: 'Level' })
  fireEvent.change(level, { target: { value: '60' } })
  fireEvent.blur(level)
  const focus = vi.spyOn(edit, 'focus')
  fireEvent.click(editor.getByRole('button', { name: 'Save' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getAllByRole('listitem')[0].textContent).toContain('The Vault')
  expect(document.activeElement).toBe(edit)
  expect(focus.mock.calls).toEqual([[{ preventScroll: true }]])
})
