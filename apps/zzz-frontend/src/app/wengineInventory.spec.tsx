import {
  createTestDBStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import { allWengineRarityKeys } from '@genshin-optimizer/zzz/consts'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import PageWengine from '@genshin-optimizer/zzz/page-wengines'
import { theme } from '@genshin-optimizer/zzz/theme'
import { getContrastRatio } from '@mui/material'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import common from '../../../../libs/common/localization/assets/locales/en/common.json'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import wengine_MagneticStormCharlie_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/wengine_MagneticStormCharlie_gen.json'
import wengineNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/wengineNames_gen.json'
import page_wengine from '../../../../libs/zzz/localization/assets/locales/en/page_wengine.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'
import { i18n, inventoryGrid, page, rowPitch } from './inventoryTestUtils'

afterAll(() => vi.unstubAllGlobals())

describe('Browsing Add W-Engine', () => {
  function renderInventory() {
    const storage = new SandboxStorage()
    const db = new ZzzDatabase(1, storage)
    db.wengines.new({
      ...initialWengine('LunarPleniluna'),
      location: 'Nicole',
      level: 2,
      modification: 0,
    })
    db.wengines.new(initialWengine('LunarDecrescent'))
    db.wengines.new(initialWengine('TheVault'))
    db.displayWengine.set({ rarity: ['B'], ascending: true })
    render(page(db, <PageWengine />))
    const query = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.change(query, { target: { value: 'Lunar' } })
    const add = screen.getByRole('button', { name: 'Add W-Engine' })
    async function openPicker() {
      await act(async () => add.focus())
      fireEvent.click(add)
      return within(
        await screen.findByRole('dialog', { name: 'Select a W-Engine' })
      )
    }
    return { storage, db, query, add, openPicker }
  }

  async function closePicker() {
    const picker = within(screen.getByRole('dialog'))
    await act(async () => {
      fireEvent.click(picker.getByRole('button', { name: 'Close' }))
    })
  }

  it('focuses catalog search on open and returns to Add on Close', async () => {
    const { add, openPicker } = renderInventory()
    const picker = await openPicker()
    expect(document.activeElement).toBe(picker.getByRole('textbox'))
    await closePicker()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(add)
  })

  it('keeps catalog rarity independent across Escape and reopening', async () => {
    const { storage, db, query, add, openPicker } = renderInventory()
    const owned = db.wengines.values
    const filters = db.displayWengine.get()
    const checkInventory = () => {
      expect(query.value).toBe('Lunar')
      expect(screen.getByText('Rarity B')).toBeTruthy()
      expect(screen.getByRole('status').textContent).toBe('2 of 3 W-Engines')
      expect(
        within(screen.getByRole('list'))
          .getAllByText(/\[Lunar\]/)
          .map((name) => name.textContent)
      ).toEqual(['[Lunar] Pleniluna', '[Lunar] Decrescent'])
      const saved = new ZzzDatabase(1, storage)
      expect(saved.displayWengine.get()).toEqual(filters)
      expect(saved.wengines.values).toEqual(owned)
    }
    checkInventory()
    const picker = await openPicker()
    expect(
      picker.getByRole('button', {
        name: 'The Vault',
        description: 'Rank A, Support',
      })
    ).toBeTruthy()
    fireEvent.click(picker.getByRole('button', { name: /^A\s*\d/ }))
    expect(picker.queryByText('[Lunar] Pleniluna')).toBeNull()
    fireEvent.change(picker.getByRole('textbox'), {
      target: { value: 'Vault' },
    })
    await act(async () => {
      fireEvent.keyDown(picker.getByRole('textbox'), { key: 'Escape' })
    })
    expect(document.activeElement).toBe(add)
    checkInventory()

    const reopened = await openPicker()
    expect(reopened.getByText('The Vault')).toBeTruthy()
    const field = reopened.getByRole<HTMLInputElement>('textbox')
    expect(field.value.slice(field.selectionStart!, field.selectionEnd!)).toBe(
      'Vault'
    )
    fireEvent.click(reopened.getByRole('button', { name: 'Clear search' }))
    expect(field.value).toBe('')
    expect(document.activeElement).toBe(field)
    expect(reopened.queryByText('[Lunar] Pleniluna')).toBeNull()
    await closePicker()
    checkInventory()
  })

  it('clears only catalog restrictions after a miss and keeps search usable', async () => {
    const { query, openPicker } = renderInventory()
    const picker = await openPicker()
    const search = picker.getByRole<HTMLInputElement>('textbox')
    const specialties = within(picker.getByRole('group', { name: 'Specialty' }))
    fireEvent.click(specialties.getByRole('button', { name: /^Attack,/ }))
    expect(picker.queryByText('[Reverb] Mark I')).toBeNull()
    fireEvent.click(picker.getByRole('button', { name: /^B\s*\d/ }))
    expect(picker.getByText('[Lunar] Pleniluna')).toBeTruthy()
    fireEvent.change(search, { target: { value: 'no such engine' } })
    expect(picker.getByRole('status').textContent).toMatch(/No W-Engines match/)
    const clear = picker.getByRole('button', { name: 'Clear all' })
    act(() => clear.focus())
    fireEvent.click(clear)
    expect(search.value).toBe('')
    expect(document.activeElement).toBe(search)
    expect(picker.getByText('[Reverb] Mark I')).toBeTruthy()
    expect(picker.getByText('The Vault')).toBeTruthy()
    await closePicker()
    expect(query.value).toBe('Lunar')
    expect(screen.getByText('Rarity B')).toBeTruthy()
  })
})

it('reveals the full W-Engine name on focus, hover and tap without editing', async () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  db.wengines.new(initialWengine('MagneticStormBravo'))
  db.wengines.new(initialWengine('MagneticStormCharlie'))
  render(page(db, <PageWengine />))
  const name = '[Magnetic Storm] Charlie'
  const trigger = screen.getByRole('button', { name })
  act(() => trigger.focus())
  const tooltip = await screen.findByRole('tooltip')
  expect(tooltip.textContent).toContain(name)
  expect(tooltip.textContent).toContain(wengine_MagneticStormCharlie_gen.phase)
  fireEvent.keyDown(trigger, { key: 'Escape' })
  expect(screen.queryByRole('tooltip')).toBeNull()
  act(() => trigger.blur())
  fireEvent.pointerEnter(trigger)
  expect((await screen.findByRole('tooltip')).textContent).toContain(name)
  fireEvent.pointerLeave(trigger)
  await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())
  fireEvent.click(trigger, { detail: 1 })
  expect(screen.getByRole('tooltip').textContent).toContain(name)
  expect(screen.queryByRole('dialog')).toBeNull()
})

async function nextFrame() {
  await act(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  )
}

it('keeps a focused top row below a taller sticky bar on resize without following offscreen focus', async () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  for (let i = 0; i < 80; i++) db.wengines.new(initialWengine('TheVault'))
  render(page(db, <PageWengine />))
  const grid = screen.getByRole('list')
  const pitch = rowPitch(grid)
  let gridTop = 90 - 4 * pitch
  vi.spyOn(grid, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(0, gridTop)
  )
  fireEvent.scroll(window)
  const row = screen.getAllByRole('listitem')[4]
  const edit = within(row).getByRole('button', { name: /^Edit / })
  act(() => edit.focus())
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation((_, y) => {
    gridTop -= y ?? 0
  })
  onTestFinished(() => {
    scroll.mockRestore()
  })
  // jsdom cannot resolve the sticky header + command bar CSS calculation.
  row.style.scrollMarginTop = '210px'
  Object.defineProperty(grid, 'clientWidth', {
    value: 680,
    configurable: true,
  })
  fireEvent.resize(window)
  fireEvent.resize(window)
  expect(scroll).not.toHaveBeenCalled()
  await nextFrame()
  expect(scroll).toHaveBeenCalledOnce()
  expect(gridTop + 2 * pitch).toBeGreaterThanOrEqual(210)
  expect(document.activeElement).toBe(edit)

  // The compact toolbar can finish reflowing after the column count settles.
  gridTop -= 40
  fireEvent.resize(window)
  await nextFrame()
  expect(gridTop + 2 * pitch).toBeGreaterThanOrEqual(210)

  gridTop = -20 * pitch
  fireEvent.scroll(window)
  Object.defineProperty(grid, 'clientWidth', { value: 360 })
  fireEvent.resize(window)
  await nextFrame()
  expect(gridTop + 4 * pitch).toBeLessThan(0)
  expect(document.activeElement).toBe(edit)
})

it('reaches and edits the final W-Engine without mounting the whole inventory', async () => {
  const storage = new SandboxStorage()
  const db = new ZzzDatabase(1, storage)
  for (let i = 1; i <= 98; i++)
    db.wengines.new(initialWengine('MagneticStormBravo'))
  const otherId = db.wengines.new({
    ...initialWengine('MagneticStormCharlie'),
    level: 59,
  })
  const lastId = db.wengines.new({
    ...initialWengine('MagneticStormCharlie'),
    level: 58,
    phase: 2,
  })
  render(page(db, <PageWengine />))
  const { grid, card } = inventoryGrid()
  expect(card(1)).toBeTruthy()
  const art = card(1)!.querySelector('img')!
  expect(art.getAttribute('loading')).toBe('eager')
  expect(art.getAttribute('fetchpriority')).toBe('high')
  expect(card(100)).toBeNull()
  const pitch = rowPitch(grid)
  let gridTop = -95 * pitch
  vi.spyOn(grid, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(0, gridTop)
  )
  fireEvent.scroll(window)
  expect(card(1)).toBeNull()
  const last = within(card(100)!)
  for (const image of card(100)!.querySelectorAll('img')) {
    expect(image.getAttribute('loading')).toBe('lazy')
    expect(image.getAttribute('decoding')).toBe('async')
    expect(getComputedStyle(image).height).toMatch(/\d/)
    expect(getComputedStyle(image).width).toMatch(/\d/)
  }
  expect(within(card(98)!).getByText('[Magnetic Storm] Bravo')).toBeTruthy()
  expect(last.getByText('[Magnetic Storm] Charlie')).toBeTruthy()
  expect(last.getByText('B')).toBeTruthy()
  expect(last.getByRole('img', { name: 'Anomaly' })).toBeTruthy()
  expect(last.getByText('Phase 2')).toBeTruthy()
  expect(last.getByText('PEN Ratio')).toBeTruthy()
  const picker = () =>
    last.getByRole<HTMLInputElement>('combobox', {
      name: 'Owner of [Magnetic Storm] Charlie, Level 58, Phase 2',
    })
  expect(picker().readOnly).toBe(true)
  act(() => picker().focus())
  fireEvent.keyDown(picker(), { key: 'ArrowDown' })
  fireEvent.change(picker(), { target: { value: 'Nicole' } })
  fireEvent.keyDown(picker(), { key: 'Enter' })
  expect(db.wengines.get(lastId)?.location).toBe('Nicole')
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation((_, y) => {
    gridTop -= y ?? 0
  })
  const singleColumnHeight = Number.parseFloat(grid.style.height)
  Object.defineProperty(grid, 'clientWidth', { value: 680 })
  // A taller toolbar pushes the focused row below the viewport before reflow.
  gridTop += 160
  vi.spyOn(card(100)!, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, gridTop + 99 * pitch, 300, pitch - 8)
  )
  fireEvent.resize(window)
  await nextFrame()
  scroll.mockRestore()
  const lastRowTop = gridTop + 49 * pitch
  expect(lastRowTop).toBeGreaterThanOrEqual(0)
  expect(lastRowTop + pitch).toBeLessThanOrEqual(window.innerHeight)
  expect(Number.parseFloat(grid.style.height)).toBeLessThan(singleColumnHeight)
  expect(document.activeElement).toBe(picker())
  expect(picker().value).toBe('Nicole')
  const copy = '[Magnetic Storm] Charlie, Level 58, Phase 2'
  const lock = screen.getByRole('button', {
    name: `Lock ${copy}`,
    pressed: false,
  })
  fireEvent.click(lock)
  expect(
    screen.getByRole('button', { name: `Lock ${copy}`, pressed: true })
  ).toBe(lock)
  const saved = new ZzzDatabase(1, storage).wengines
  expect(saved.get(lastId)).toMatchObject({ lock: true, location: 'Nicole' })
  expect(saved.get(otherId)).toMatchObject({ lock: false, location: '' })
  fireEvent.click(screen.getByRole('button', { name: `Edit ${copy}` }))
  const editor = within(
    await screen.findByRole('dialog', { name: 'Edit W-Engine' })
  )
  expect(editor.getByText('[Magnetic Storm] Charlie')).toBeTruthy()
  expect(editor.getByText('Phase 2')).toBeTruthy()
})

describe('W-Engine specialty filters', () => {
  function inventoryWithSpecialties() {
    const storage = new SandboxStorage()
    const db = new ZzzDatabase(1, storage)
    db.wengines.new(initialWengine('LunarPleniluna'))
    db.wengines.new(initialWengine('TheVault'))
    db.wengines.new(initialWengine('ReverbMarkI'))
    render(page(new ZzzDatabase(1, storage), <PageWengine />))
    return within(screen.getByRole('group', { name: 'Specialty' }))
  }

  it('identifies All and every selected specialty even with no owned copies', () => {
    const db = new ZzzDatabase(1, createTestDBStorage())
    render(page(db, <PageWengine />))

    const filters = within(screen.getByRole('group', { name: 'Specialty' }))
    expect(
      filters.getByRole('button', { name: 'All specialties', pressed: true })
        .textContent
    ).toContain('All')
    for (const specialty of [
      'Attack',
      'Stun',
      'Anomaly',
      'Support',
      'Defense',
      'Rupture',
      'Armorer',
    ])
      expect(
        filters.getByRole('button', {
          name: `${specialty}, 0 of 0 shown`,
          pressed: true,
        })
      ).toBeTruthy()
  })

  it('isolates a specialty from All and restores all copies on a second press', async () => {
    const filters = inventoryWithSpecialties()
    const all = filters.getByRole('button', { name: 'All specialties' })
    const attack = filters.getByRole('button', {
      name: 'Attack, 1 of 1 shown',
    })
    await act(async () => all.focus())
    await act(async () => {
      fireEvent.keyDown(all, { key: 'ArrowRight' })
    })
    expect(document.activeElement).toBe(attack)
    fireEvent.click(attack)
    expect(all.getAttribute('aria-pressed')).toBe('false')
    expect(
      filters.getByRole('button', {
        name: 'Support, 0 of 2 shown',
        pressed: false,
      })
    ).toBeTruthy()
    expect(screen.getByText(wengineNames_gen.LunarPleniluna)).toBeTruthy()
    expect(screen.queryByText(wengineNames_gen.TheVault)).toBeNull()

    fireEvent.click(attack)
    expect(all.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText(wengineNames_gen.TheVault)).toBeTruthy()
    expect(screen.getByText(wengineNames_gen.ReverbMarkI)).toBeTruthy()
  })

  it('names the selected specialties and returns focus to All after keyboard removal', async () => {
    const filters = inventoryWithSpecialties()
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Vault' },
    })
    fireEvent.click(
      filters.getByRole('button', { name: 'Support, 1 of 2 shown' })
    )
    fireEvent.click(
      filters.getByRole('button', { name: 'Attack, 0 of 1 shown' })
    )
    const remove = screen.getByRole('button', {
      name: 'Remove specialty filter for Support, Attack',
    })
    await act(async () => remove.focus())
    await act(async () => {
      fireEvent.keyDown(remove, { key: 'Delete' })
      fireEvent.keyUp(remove, { key: 'Delete' })
    })
    expect(document.activeElement).toBe(
      filters.getByRole('button', { name: 'All specialties', pressed: true })
    )
    expect(
      screen.queryByRole('button', { name: /Remove specialty/ })
    ).toBeNull()
    expect(screen.getByText(wengineNames_gen.TheVault)).toBeTruthy()
    expect(screen.queryByText(wengineNames_gen.ReverbMarkI)).toBeNull()
  })

  it('keeps catalog totals in Add when filtering and restoring specialties', async () => {
    const storage = new SandboxStorage()
    const db = new ZzzDatabase(1, storage)
    render(page(db, <PageWengine />))
    fireEvent.click(
      screen.getByRole('button', { name: page_wengine.addWengine })
    )
    await screen.findByText(wengineNames_gen.TheVault)
    const filters = within(screen.getByRole('group', { name: 'Specialty' }))
    const all = filters.getByRole('button', {
      name: 'All specialties',
      pressed: true,
    })
    const support = filters.getByRole('button', { name: /^Support,/ })
    const total = support.getAttribute('aria-label')?.match(/\d+/)?.[0]
    expect(Number(total)).toBeGreaterThan(1)
    expect(support.getAttribute('aria-label')).toBe(
      `Support, ${total} of ${total} shown`
    )
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Vault' },
    })
    expect(
      filters.getByRole('button', {
        name: `Support, 1 of ${total} shown`,
        pressed: true,
      })
    ).toBeTruthy()
    fireEvent.click(filters.getByRole('button', { name: /^Attack,/ }))
    expect(
      filters.getByRole('button', {
        name: `Support, 0 of ${total} shown`,
        pressed: false,
      })
    ).toBeTruthy()
    expect(screen.queryByText(wengineNames_gen.TheVault)).toBeNull()
    expect(screen.getByText(/^Attack, 0 of \d+ shown$/)).toBeTruthy()
    fireEvent.click(all)
    expect(screen.getByText(wengineNames_gen.TheVault)).toBeTruthy()
    expect(new ZzzDatabase(1, storage).wengines.entries).toHaveLength(0)
  })
})

describe('W-Engine names', () => {
  const catalog = new Set<string>(Object.values(wengineNames_gen))
  const visibleNames = () =>
    screen
      .queryAllByText((text) => catalog.has(text))
      .map((node) => node.textContent)

  it('finds an owned W-Engine by its full or partial displayed name', () => {
    const db = new ZzzDatabase(1, createTestDBStorage())
    db.wengines.new(initialWengine('TheVault'))
    render(page(db, <PageWengine />))
    const search = screen.getByRole('textbox', { name: 'W-Engine name' })
    expect(search).toBe(screen.getByPlaceholderText('W-Engine name'))
    for (const value of ['The Vault', 'Vault', '  tHE   vAUlt  ']) {
      fireEvent.change(search, { target: { value } })
      expect(visibleNames()).toEqual(['The Vault'])
    }
    fireEvent.change(search, { target: { value: 'unrelated' } })
    expect(visibleNames()).toEqual([])
  })

  it('keeps saved copies distinct when searching for a punctuated name', () => {
    const storage = new SandboxStorage()
    const db = new ZzzDatabase(1, storage)
    const copy = initialWengine('LunarPleniluna')
    db.wengines.new(copy)
    db.wengines.new({ ...copy, level: 2, modification: 0 })
    db.wengines.new(initialWengine('ElectroLipGloss'))
    render(page(new ZzzDatabase(1, storage), <PageWengine />))
    const search = screen.getByRole('textbox', {
      name: page_wengine.wengineName,
    })
    fireEvent.change(search, { target: { value: '[Lunar] Pleniluna' } })
    expect(visibleNames()).toEqual(['[Lunar] Pleniluna', '[Lunar] Pleniluna'])
    expect(screen.getByText('Lv.2')).toBeTruthy()
    fireEvent.change(search, { target: { value: 'Electro-Lip Gloss' } })
    expect(visibleNames()).toEqual(['Electro-Lip Gloss'])
  })

  it('searches the Add catalog by the same displayed names and punctuation', async () => {
    const db = new ZzzDatabase(1, createTestDBStorage())
    render(page(db, <PageWengine />))
    fireEvent.click(screen.getByRole('button', { name: 'Add W-Engine' }))
    await screen.findByText('The Vault')
    const search = screen.getByRole('textbox', { name: 'W-Engine name' })
    const picker = screen.getByRole('dialog', { name: 'Select a W-Engine' })
    expect(search).toBe(within(picker).getByLabelText('W-Engine name'))
    for (const [value, match] of [
      ['The Vault', 'The Vault'],
      ['Vault', 'The Vault'],
      ['  tHE   vAUlt  ', 'The Vault'],
      ['[Lunar] Pleniluna', '[Lunar] Pleniluna'],
      ['Electro-Lip Gloss', 'Electro-Lip Gloss'],
    ]) {
      fireEvent.change(search, { target: { value } })
      expect(visibleNames()).toEqual([match])
    }
    fireEvent.change(search, { target: { value: 'unrelated' } })
    expect(visibleNames()).toEqual([])
  })

  it('orders displayed names in either direction and keeps Level numeric', () => {
    const db = new ZzzDatabase(1, createTestDBStorage())
    db.wengines.new({
      ...initialWengine('TheVault'),
      level: 2,
      modification: 0,
    })
    db.wengines.new(initialWengine('Housekeeper'))
    db.wengines.new({
      ...initialWengine('LunarPleniluna'),
      level: 10,
      modification: 0,
    })
    render(page(db, <PageWengine />))
    expect(visibleNames()).toEqual([
      'Housekeeper',
      '[Lunar] Pleniluna',
      'The Vault',
    ])
    fireEvent.click(screen.getByRole('button', { name: 'Descending' }))
    expect(visibleNames()).toEqual([
      'The Vault',
      '[Lunar] Pleniluna',
      'Housekeeper',
    ])
    fireEvent.click(screen.getByRole('button', { name: 'Level' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Name' }))
    expect(visibleNames()).toEqual([
      '[Lunar] Pleniluna',
      'Housekeeper',
      'The Vault',
    ])
    fireEvent.click(screen.getByRole('button', { name: 'Ascending' }))
    expect(visibleNames()).toEqual([
      'The Vault',
      'Housekeeper',
      '[Lunar] Pleniluna',
    ])
  })

  it('keeps rarity and name tie breaks in both directions for equal levels', () => {
    const db = new ZzzDatabase(1, createTestDBStorage())
    // Rarities from libs/zzz/stats/src/wengineStat_gen.json.
    db.wengines.new(initialWengine('LunarPleniluna'))
    db.wengines.new(initialWengine('TheVault'))
    db.wengines.new(initialWengine('Housekeeper'))
    db.displayWengine.set({ sortType: 'rarity', ascending: false })
    render(page(db, <PageWengine />))
    expect(visibleNames()).toEqual([
      'Housekeeper',
      'The Vault',
      '[Lunar] Pleniluna',
    ])
    fireEvent.click(screen.getByRole('button', { name: 'Descending' }))
    expect(visibleNames()).toEqual([
      '[Lunar] Pleniluna',
      'The Vault',
      'Housekeeper',
    ])
  })

  it('reorders names when the active locale changes', async () => {
    const db = new ZzzDatabase(1, createTestDBStorage())
    db.wengines.new(initialWengine('TheVault'))
    db.wengines.new(initialWengine('Housekeeper'))
    db.displayWengine.set({ sortType: 'name', ascending: true })
    const translations = i18n.cloneInstance({
      forkResourceStore: true,
      fallbackLng: 'en',
    })
    // Synthetic labels isolate the difference between German and Turkish collation.
    for (const language of ['de', 'tr'])
      translations.addResources(language, 'wengineNames_gen', {
        TheVault: 'Öa',
        Housekeeper: 'Oz',
      })
    await translations.changeLanguage('de')
    render(page(db, <PageWengine />, translations))
    const names = () =>
      screen.getAllByText(/^(Öa|Oz)$/).map((node) => node.textContent)
    expect(names()).toEqual(['Öa', 'Oz'])
    await act(async () => {
      await translations.changeLanguage('tr')
    })
    expect(names()).toEqual(['Oz', 'Öa'])
  })
})

describe('W-Engine equipment filters', () => {
  function renderWengines() {
    const storage = new SandboxStorage()
    const db = new ZzzDatabase(1, storage)
    const first = db.wengines.new({
      ...initialWengine('LunarPleniluna'),
      location: 'Soldier11',
    })
    const second = db.wengines.new({
      ...initialWengine('LunarDecrescent'),
      location: 'ZhuYuan',
    })
    const spare = db.wengines.new(initialWengine('LunarNoviluna'))
    const translations = i18n.cloneInstance({ forkResourceStore: true })
    translations.addResourceBundle('en', 'charNames_gen', charNames_gen)
    translations.addResourceBundle('en', 'common', common)
    const { container } = render(page(db, <PageWengine />, translations))
    return { container, storage, first, second, spare }
  }

  it('names the drawer and returns focus to More filters after Escape and Close', async () => {
    renderWengines()
    const opener = screen.getByRole('button', { name: 'More filters' })
    act(() => opener.focus())
    fireEvent.click(opener)
    const drawer = screen.getByRole('dialog', { name: 'W-Engine filters' })
    fireEvent.keyDown(drawer, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(opener)

    // A touch or pointer click may leave the opener unfocused.
    act(() => opener.blur())
    fireEvent.click(opener)
    const reopened = within(screen.getByRole('dialog'))
    fireEvent.click(reopened.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(opener)
  })

  it('narrows equipped copies directly by localized agent and keeps the spare', async () => {
    const { container, storage, first, second, spare } = renderWengines()
    expect(screen.getByDisplayValue('Soldier 11')).toBeTruthy()
    expect(screen.getByDisplayValue('Zhu Yuan')).toBeTruthy()
    fireEvent.click(screen.getByText('More filters'))
    const drawer = within(screen.getByRole('dialog'))
    const owners = drawer.getByRole('combobox', { name: 'Agents' })
    fireEvent.mouseDown(owners)
    fireEvent.click(screen.getByRole('option', { name: 'Soldier 11 1' }))
    fireEvent.keyDown(owners, { key: 'Escape' })
    fireEvent.click(drawer.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    expect(screen.getByText('Equipped by Soldier 11')).toBeTruthy()
    expect(screen.queryByText('Equipped hidden')).toBeNull()
    expect(container.textContent).toContain('2 of 3')
    expect(screen.getByDisplayValue('Soldier 11')).toBeTruthy()
    expect(screen.queryByDisplayValue('Zhu Yuan')).toBeNull()
    expect(screen.getByDisplayValue('Inventory')).toBeTruthy()
    const saved = new ZzzDatabase(1, storage)
    expect(saved.wengines.get(first)?.location).toBe('Soldier11')
    expect(saved.wengines.get(second)?.location).toBe('ZhuYuan')
    expect(saved.wengines.get(spare)?.location).toBe('')
  })

  it('removes one agent at a time and restores all equipped copies after the last chip', async () => {
    const { container } = renderWengines()
    fireEvent.click(screen.getByText('More filters'))
    const drawer = within(screen.getByRole('dialog'))
    fireEvent.click(drawer.getByRole('button', { name: /Unequipped/i }))
    const owners = drawer.getByRole('combobox', { name: 'Agents' })
    fireEvent.mouseDown(owners)
    fireEvent.click(screen.getByRole('option', { name: 'Soldier 11 1' }))
    fireEvent.click(screen.getByRole('option', { name: 'Zhu Yuan 0/1' }))
    fireEvent.keyDown(owners, { key: 'Escape' })
    fireEvent.click(drawer.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    expect(screen.getByText('Unequipped hidden')).toBeTruthy()
    expect(container.textContent).toContain('2 of 3')
    expect(screen.queryByDisplayValue('Inventory')).toBeNull()
    const removeAgent = (name: RegExp) =>
      act(async () => {
        fireEvent.keyUp(screen.getByRole('button', { name }), {
          key: 'Delete',
        })
      })
    await removeAgent(/Equipped by Soldier 11/)
    expect(container.textContent).toContain('1 of 3')
    expect(screen.queryByDisplayValue('Soldier 11')).toBeNull()
    expect(screen.getByDisplayValue('Zhu Yuan')).toBeTruthy()
    await removeAgent(/Equipped by Zhu Yuan/)
    expect(screen.queryByText('Equipped hidden')).toBeNull()
    expect(container.textContent).toContain('2 of 3')
    expect(screen.getByDisplayValue('Soldier 11')).toBeTruthy()
    expect(screen.getByDisplayValue('Zhu Yuan')).toBeTruthy()
    expect(screen.queryByDisplayValue('Inventory')).toBeNull()
  })

  it('explains how to restore a scope when both are off and clears specific agents on All', async () => {
    const { container } = renderWengines()
    const bar = within(container)
    fireEvent.click(screen.getByText('More filters'))
    const drawer = within(screen.getByRole('dialog'))
    const allEquipped = (pressed: boolean, count: string) =>
      drawer.getByRole('button', {
        name: `All equipped W-Engines ${count}`,
        pressed,
      })
    const unequipped = (pressed: boolean, count: string) =>
      drawer.getByRole('button', {
        name: `Unequipped W-Engines ${count}`,
        pressed,
      })
    fireEvent.click(unequipped(true, '1'))
    fireEvent.click(allEquipped(true, '2'))
    expect(unequipped(false, '0/1')).toBeTruthy()
    expect(allEquipped(false, '0/2')).toBeTruthy()
    expect(container.textContent).toContain('0 of 3')
    expect(bar.getByText('Equipped hidden')).toBeTruthy()
    expect(bar.getByText('Unequipped hidden')).toBeTruthy()
    expect(drawer.getByText(/Turn on.*or choose an agent/)).toBeTruthy()

    const owners = drawer.getByRole('combobox', { name: 'Agents' })
    fireEvent.mouseDown(owners)
    fireEvent.click(screen.getByRole('option', { name: 'Zhu Yuan 0/1' }))
    fireEvent.keyDown(owners, { key: 'Escape' })
    expect(drawer.queryByText(/Turn on.*or choose an agent/)).toBeNull()
    expect(bar.queryByText('Equipped hidden')).toBeNull()
    expect(bar.getByText('Equipped by Zhu Yuan')).toBeTruthy()
    expect(container.textContent).toContain('1 of 3')
    fireEvent.click(allEquipped(false, '1/2'))
    expect(bar.queryByText('Equipped by Zhu Yuan')).toBeNull()
    expect(container.textContent).toContain('2 of 3')
    fireEvent.click(allEquipped(true, '2'))
    expect(bar.getByText('Equipped hidden')).toBeTruthy()
    fireEvent.click(unequipped(false, '0/1'))
    expect(unequipped(true, '1')).toBeTruthy()
    fireEvent.click(drawer.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(bar.getByDisplayValue('Inventory')).toBeTruthy()
    expect(bar.queryByDisplayValue('Zhu Yuan')).toBeNull()
  })
})

describe('W-Engine inventory results and recovery', () => {
  function populatedInventory(storage = new SandboxStorage()) {
    const db = new ZzzDatabase(1, storage)
    db.wengines.new(initialWengine('TheVault'))
    db.wengines.new({ ...initialWengine('LunarPleniluna'), lock: true })
    db.displayWengine.set({ sortType: 'name', ascending: true })
    render(page(db, <PageWengine />))
    return screen.getByRole<HTMLInputElement>('textbox')
  }

  function expectNameAscending() {
    expect(screen.getByRole('button', { name: 'Name' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Ascending' })).toBeTruthy()
  }

  it('announces matching copies without taking search focus and recovers from a query miss', () => {
    const search = populatedInventory()
    const count = screen.getByRole('status')
    act(() => search.focus())
    fireEvent.change(search, { target: { value: 'vault' } })
    expect(count.textContent).toBe('1 of 2 W-Engines')
    expect(screen.getByRole('listitem').textContent).toContain(
      wengineNames_gen.TheVault
    )
    fireEvent.change(search, { target: { value: 'missing' } })
    expect(document.activeElement).toBe(search)
    expect(count.textContent).toBe('0 of 2 W-Engines')
    expect(screen.queryByRole('listitem')).toBeNull()
    expect(screen.queryByText('No W-Engines yet')).toBeNull()
    expect(
      screen.getByRole('heading', {
        name: 'No W-Engines match your search or filters',
      })
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
    expect(search.value).toBe('')
    expect(count.textContent).toBe('2 W-Engines')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expectNameAscending()
  })

  async function filterLocked() {
    fireEvent.click(screen.getByRole('button', { name: 'More filters' }))
    const drawer = within(
      await screen.findByRole('dialog', { name: 'W-Engine filters' })
    )
    fireEvent.click(drawer.getByRole('button', { name: /^Locked / }))
    return drawer
  }

  async function closeDrawer() {
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  }

  it('shows the remaining name query in the drawer and clears it independently', async () => {
    const search = populatedInventory()
    fireEvent.change(search, { target: { value: 'vault' } })
    const drawer = await filterLocked()
    expect(drawer.getByText('vault')).toBeTruthy()
    fireEvent.click(drawer.getByRole('button', { name: 'Clear search' }))
    await closeDrawer()
    expect(search.value).toBe('')
    expect(screen.getByText('Locked only')).toBeTruthy()
    expect(screen.getByRole('listitem').textContent).toContain(
      wengineNames_gen.LunarPleniluna
    )
  })

  it('announces drawer changes and resets filters without clearing the search or sort', async () => {
    const search = populatedInventory()
    fireEvent.change(search, { target: { value: 'vault' } })
    const drawer = await filterLocked()
    const count = within(
      drawer.getByRole('heading', { name: /W-Engine filters/ })
    ).getByRole('status')
    expect(count.textContent).toBe('0 of 2 W-Engines')
    fireEvent.click(drawer.getByRole('button', { name: 'Reset filters' }))
    expect(count.textContent).toBe('1 of 2 W-Engines')
    await closeDrawer()
    expect(search.value).toBe('vault')
    expect(screen.queryByText('Locked only')).toBeNull()
    expect(screen.getByRole('listitem').textContent).toContain(
      wengineNames_gen.TheVault
    )
    expectNameAscending()
  })

  it('clears only search and returns focus to the field with the locked filter still applied', async () => {
    const search = populatedInventory()
    await filterLocked()
    await closeDrawer()
    fireEvent.change(search, { target: { value: 'vault' } })
    expect(screen.getByRole('status').textContent).toBe('0 of 2 W-Engines')
    const clear = screen.getByRole('button', { name: 'Clear search' })
    await act(async () => clear.focus())
    fireEvent.click(clear)
    expect(document.activeElement).toBe(search)
    expect(search.value).toBe('')
    expect(screen.getByText('Locked only')).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('1 of 2 W-Engines')
    expect(screen.getByRole('listitem').textContent).toContain(
      wengineNames_gen.LunarPleniluna
    )
    expectNameAscending()
  })

  it.each(['', 'lunar'])(
    'clears a single filter and any query (%s) while preserving the saved copies and sort',
    async (query) => {
      const storage = new SandboxStorage()
      const search = populatedInventory(storage)
      await filterLocked()
      await closeDrawer()
      if (query) fireEvent.change(search, { target: { value: query } })
      expect(screen.getByText('Locked only')).toBeTruthy()
      expect(screen.getByRole('status').textContent).toBe('1 of 2 W-Engines')
      const clear = screen.getByRole('button', { name: 'Clear all' })
      await act(async () => clear.focus())
      fireEvent.click(clear)
      expect(document.activeElement).toBe(search)
      expect(search.value).toBe('')
      expect(screen.queryByText('Locked only')).toBeNull()
      expect(screen.queryByText('Clear all')).toBeNull()
      expect(screen.getAllByRole('listitem')).toHaveLength(2)
      expectNameAscending()
      const saved = new ZzzDatabase(1, storage)
      expect(saved.wengines.values).toMatchObject([
        { key: 'TheVault', lock: false },
        { key: 'LunarPleniluna', lock: true },
      ])
      expect(saved.displayWengine.get()).toMatchObject({
        sortType: 'name',
        ascending: true,
      })
    }
  )

  it('points new players to Add W-Engine when there are no owned copies', () => {
    const db = new ZzzDatabase(1, createTestDBStorage())
    render(page(db, <PageWengine />))
    expect(
      screen.getByRole('heading', { name: 'No W-Engines yet' })
    ).toBeTruthy()
    expect(screen.getByText(/Select Add W-Engine/)).toBeTruthy()
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Add W-Engine' })
        .disabled
    ).toBe(false)
    expect(screen.getByRole('status').textContent).toBe('0 W-Engines')
    expect(screen.queryByText('Clear all')).toBeNull()
  })
})

describe('W-Engine controls on narrow screens', () => {
  beforeAll(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: [
        theme.breakpoints.down('sm'),
        theme.breakpoints.down('xl'),
      ].includes(`@media ${query}`),
      addEventListener() {},
      removeEventListener() {},
    }))
  })

  it('keeps the sort direction named and operable as an icon beside filtered results', () => {
    const db = new ZzzDatabase(1, createTestDBStorage())
    db.wengines.set('first', initialWengine('LunarPleniluna'))
    db.wengines.set('second', initialWengine('TheVault'))
    render(page(db, <PageWengine />))

    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Lunar' },
    })
    expect(screen.getByText(wengineNames_gen.LunarPleniluna)).toBeTruthy()
    expect(screen.queryByText(wengineNames_gen.TheVault)).toBeNull()
    const count = screen.getByRole('status')
    expect(count.textContent).toBe('1 of 2 W-Engines')
    expect(getComputedStyle(count).whiteSpace).toBe('nowrap')
    const direction = screen.getByRole('button', { name: 'Descending' })
    expect(direction.textContent).toBe('')
    fireEvent.click(direction)
    expect(screen.getByRole('button', { name: 'Ascending' })).toBe(direction)
  })

  it('keeps filtered specialty totals accessible without displaying them', () => {
    const db = new ZzzDatabase(1, createTestDBStorage())
    db.wengines.set('first', initialWengine('LunarPleniluna'))
    db.wengines.set('second', initialWengine('TheVault'))
    render(page(db, <PageWengine />))

    const search = screen.getByRole('textbox')
    fireEvent.change(search, { target: { value: 'Lunar' } })
    const excluded = screen.getByRole('button', {
      name: 'Support, 0 of 1 shown',
    })
    expect(excluded.textContent).toBe('')
    fireEvent.click(excluded)
    fireEvent.change(search, { target: { value: '' } })
    expect(screen.queryByText(wengineNames_gen.LunarPleniluna)).toBeNull()
    expect(screen.getByText(wengineNames_gen.TheVault)).toBeTruthy()
  })

  it('lets the Add catalog scroll separately from search and dismissal', async () => {
    const storage = new SandboxStorage()
    const db = new ZzzDatabase(1, storage)
    db.wengines.new(initialWengine('LunarPleniluna'))
    const { unmount } = render(page(db, <PageWengine />))
    fireEvent.click(
      screen.getByRole('button', { name: page_wengine.addWengine })
    )
    const picker = within(
      await screen.findByRole('dialog', { name: page_wengine.selectWengine })
    )
    const search = picker.getByRole('textbox')
    const catalog = picker.getByRole('list')
    for (const rank of allWengineRarityKeys) {
      const button = picker.getByText(rank).closest('button')!
      expect(getComputedStyle(button).flexGrow).toBe('1')
    }
    expect(getComputedStyle(catalog).overflowY).toBe('auto')
    expect(catalog.contains(search)).toBe(false)
    expect(
      catalog.contains(picker.getByRole('button', { name: ui.close }))
    ).toBe(false)
    fireEvent.change(search, { target: { value: 'Vault' } })
    const lastSpecialty = picker.getByRole('button', {
      name: /^Armorer, 0 of /,
    })
    expect(lastSpecialty.textContent).toBe('')
    fireEvent.click(lastSpecialty)
    expect(within(catalog).queryByText(wengineNames_gen.TheVault)).toBeNull()
    fireEvent.click(lastSpecialty)
    expect(
      within(catalog).getByRole('button', { name: /The Vault/ })
    ).toBeTruthy()
    fireEvent.keyDown(search, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    unmount()
    render(page(new ZzzDatabase(1, storage), <PageWengine />))
    expect(screen.getByText(wengineNames_gen.LunarPleniluna)).toBeTruthy()
    expect(screen.queryByText(wengineNames_gen.TheVault)).toBeNull()
  })

  it('keeps the enabled More filters label readable on the sticky bar', () => {
    const db = new ZzzDatabase(1, createTestDBStorage())
    db.wengines.new(initialWengine('TheVault'))
    render(page(db, <PageWengine />))
    const filters = screen.getByRole<HTMLButtonElement>('button', {
      name: ui.moreFilters,
    })
    expect(filters.disabled).toBe(false)
    // The lightest possible bar background, with white content behind its 96% tint.
    expect(
      getContrastRatio(getComputedStyle(filters).color, 'rgb(22, 25, 35)')
    ).toBeGreaterThanOrEqual(4.5)
  })
})
