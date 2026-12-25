import {
  createTestDBStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import {
  discSlotToMainStatKeys,
  type LocationKey,
} from '@genshin-optimizer/zzz/consts'
import {
  type ICachedDisc,
  initialWengine,
  loadLiveImport,
  ZzzDatabase,
  importZOOD,
} from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import PageDiscs from '@genshin-optimizer/zzz/page-discs'
import PageWengine from '@genshin-optimizer/zzz/page-wengines'
import { theme } from '@genshin-optimizer/zzz/theme'
import {
  CompactDiscCard,
  DiscFilterDisplay,
  DiscInventory,
  useDiscFilterTotals,
} from '@genshin-optimizer/zzz/ui/disc'
import {
  DiscEditor,
  DiscEditorSnackbarProvider,
} from '@genshin-optimizer/zzz/ui/disc-editor'
// The editor imports its body on demand. Load it before the tests start.
import '@genshin-optimizer/zzz/ui/disc-editor-body'
import type { IDisc } from '@genshin-optimizer/zzz/zood'
import { getContrastRatio, ThemeProvider } from '@mui/material'
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { createInstance } from 'i18next'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import common from '../../../../libs/common/localization/assets/locales/en/common.json'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import discNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/discNames_gen.json'
import wengine_MagneticStormCharlie_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/wengine_MagneticStormCharlie_gen.json'
import wengineNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/wengineNames_gen.json'
import disc from '../../../../libs/zzz/localization/assets/locales/en/disc.json'
import page_wengine from '../../../../libs/zzz/localization/assets/locales/en/page_wengine.json'
import statKey_gen from '../../../../libs/zzz/localization/assets/locales/en/statKey_gen.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'

const i18n = createInstance()
beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    resources: {
      en: {
        disc,
        discNames_gen,
        statKey_gen,
        ui,
        page_wengine,
        wengineNames_gen,
        wengine_MagneticStormCharlie_gen,
      },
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
afterAll(() => vi.unstubAllGlobals())

function inventory() {
  const db = new ZzzDatabase(1, createTestDBStorage())
  const base: IDisc = {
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
  }
  db.discs.set('equipped', {
    ...base,
    level: 3,
    location: 'Nicole',
    lock: true,
    substats: [...base.substats, { key: 'pen', upgrades: 1 }],
  })
  db.discs.set('spare', base)
  db.discs.set('otherSlot', {
    ...base,
    rarity: 'A',
    slotKey: '6',
    substats: base.substats.slice(0, 2),
  })
  db.discs.set('otherSet', {
    ...base,
    setKey: 'SwingJazz',
    mainStatKey: 'anomProf',
    location: 'Anby',
    lock: true,
  })
  return db
}

function page(
  database: ZzzDatabase,
  children: ReactNode = <DiscInventory onEdit={() => {}} />,
  translations = i18n
) {
  return (
    <I18nextProvider i18n={translations}>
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

// ZZZ 3.4: one ATK roll is 13 on A-Rank discs and 6 on B-Rank ones, and their HP
// main stat goes from 367 to 1468 and from 183 to 732.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/RandPropertyLibraryTemplateTb.json#L3-L572
it.each([
  ['A', 12, '1468', '26'],
  ['B', 9, '732', '12'],
] as const)(
  'shows the flat stats of %s-Rank discs in the inventory and on their compact card',
  async (rarity, level, hp, atk) => {
    const db = new ZzzDatabase(1, createTestDBStorage())
    db.discs.set('disc', {
      setKey: 'AstralVoice',
      rarity,
      slotKey: '1',
      mainStatKey: 'hp',
      level,
      substats: [{ key: 'atk', upgrades: 2 }],
      location: '',
      lock: false,
      trash: false,
    })
    const { container, unmount } = render(page(db))
    await waitFor(() =>
      expect(container.querySelector('.disc-row')).toBeTruthy()
    )
    const row = container.querySelector('.disc-row')!.textContent
    expect(row).toContain(hp)
    expect(row).toContain(`ATK${atk}+1`)
    unmount()

    const card = render(
      page(db, <CompactDiscCard slotKey="1" disc={db.discs.get('disc')!} />)
    )
    expect(await card.findByText(hp)).toBeTruthy()
    expect(
      card.container.querySelector('[data-stat="atk"]')!.textContent
    ).toContain(atk)
  }
)

it('keeps focus in the Disc Editor when dismissing and selecting a substat', async () => {
  const db = inventory()
  const close = vi.fn()
  render(
    page(
      db,
      <DiscEditorSnackbarProvider>
        <DiscEditor
          disc={db.discs.get('spare')!}
          show
          onShow={vi.fn()}
          onClose={close}
        />
      </DiscEditorSnackbarProvider>
    )
  )
  // Inside `act`, React shows the loaded editor without its 300 ms pause.
  await act(() => vi.dynamicImportSettled())
  const picker = await screen.findByRole(
    'button',
    { name: 'Substat 4' },
    { timeout: 10000 }
  )
  expect(screen.queryByRole('menu')).toBeNull()
  await act(async () => {
    fireEvent.click(picker)
  })
  expect(screen.getAllByRole('menuitem')).toContain(document.activeElement)
  await act(async () => {
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  })
  expect(document.activeElement).toBe(picker)
  expect(screen.queryByRole('menu')).toBeNull()
  await act(async () => {
    fireEvent.click(picker)
  })
  await act(async () => {
    fireEvent.click(screen.getByRole('menuitem', { name: 'PEN' }))
  })
  expect(picker.textContent).toContain('PEN')
  expect(document.activeElement).toBe(picker)
  expect(close).not.toHaveBeenCalled()
}, 20000)

it('delays set details, shows localized bonuses and dismisses on click or Escape', async () => {
  const translations = i18n.cloneInstance({ forkResourceStore: true })
  translations.addResource('en', 'disc', 'setEffectNum', 'Bonus × {{setNum}}')
  render(page(inventory(), undefined, translations))
  const name = screen.getAllByRole('button', { name: /Astral Voice/ })[0]
  fireEvent.pointerEnter(name)
  expect(screen.queryByRole('tooltip')).toBeNull()
  const tooltip = await screen.findByRole('tooltip')
  fireEvent.pointerLeave(name, { relatedTarget: tooltip })
  fireEvent.pointerEnter(tooltip, { relatedTarget: name })
  expect(screen.getByRole('tooltip')).toBe(tooltip)
  expect(tooltip.textContent).toContain('Bonus × 2')
  expect(tooltip.textContent).toContain('Bonus × 4')
  fireEvent.click(name)
  await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())
  fireEvent.pointerLeave(name)
  act(() => name.focus())
  expect(document.activeElement).toBe(name)
  expect((await screen.findByRole('tooltip')).id).toBe(
    name.getAttribute('aria-describedby')
  )
  fireEvent.keyDown(name, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())
})

it('hands set details from keyboard focus to a hovered disc without leaving two descriptions open', async () => {
  render(page(inventory()))
  const first = screen.getAllByRole('button', { name: /Astral Voice/ })[0]
  const next = screen.getByRole('button', { name: /Swing Jazz/ })
  act(() => first.focus())
  await screen.findByRole('tooltip')
  fireEvent.pointerEnter(next)
  await waitFor(() => expect(next.hasAttribute('aria-describedby')).toBe(true))
  expect(first.hasAttribute('aria-describedby')).toBe(false)
  expect(screen.getByRole('tooltip').id).toBe(
    next.getAttribute('aria-describedby')
  )
  fireEvent.keyDown(first, { key: 'Escape' })
  expect(screen.queryByRole('tooltip')).toBeNull()
  expect(document.activeElement).toBe(first)
})

it('prioritizes the first disc while reserving space for disc and owner images', () => {
  const { container } = render(page(inventory()))
  const images = container.querySelectorAll('img')
  const first = screen.getAllByRole('listitem')[0].querySelector('img')!
  expect(first.getAttribute('loading')).toBe('eager')
  expect(first.getAttribute('fetchpriority')).toBe('high')
  for (const image of images) {
    expect(image.getAttribute('decoding')).toBe('async')
    const { width, height } = getComputedStyle(image)
    expect(width).toMatch(/\d/)
    expect(height).toMatch(/\d/)
  }
})

it('relabels equipped and unequipped discs when the language changes with the inventory open', async () => {
  // The shipped agent catalog only has English names. Give this instance a
  // second catalog so a stale translation cannot pass via English fallback.
  const translations = i18n.cloneInstance({
    forkResourceStore: true,
    fallbackLng: 'en',
  })
  translations.addResources('en', 'common', { inventory: 'Inventory' })
  translations.addResources('en', 'charNames_gen', {
    Nicole: 'Nicole',
    Anby: 'Anby',
  })
  translations.addResources('ja', 'common', { inventory: '所持品' })
  translations.addResources('ja', 'charNames_gen', {
    Nicole: 'ニコ',
    Anby: 'アンビー',
  })
  render(page(inventory(), undefined, translations))
  const owners = () =>
    screen
      .getAllByRole<HTMLInputElement>('combobox')
      .map((input) => input.value)
  expect(owners()).toEqual(['Nicole', 'Inventory', 'Inventory', 'Anby'])
  await act(async () => {
    await translations.changeLanguage('ja')
  })
  expect(owners()).toEqual(['ニコ', '所持品', '所持品', 'アンビー'])
})

it('activates only the focused picker and equips a disc from the keyboard', () => {
  const db = inventory()
  render(page(db))
  const pickers = () =>
    screen.getAllByRole<HTMLInputElement>('combobox', {
      name: 'Characters Slot 4',
    })
  expect(pickers().every((input) => input.readOnly)).toBe(true)
  act(() => pickers()[1].focus())
  const input = pickers()[1]
  expect(document.activeElement).toBe(input)
  expect(input.readOnly).toBe(false)
  expect(input.selectionStart).toBe(0)
  expect(input.selectionEnd).toBe(input.value.length)
  expect(pickers()[0].readOnly).toBe(true)
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  expect(input.getAttribute('aria-expanded')).toBe('true')
  fireEvent.change(input, { target: { value: 'nicole' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(db.discs.get('spare')?.location).toBe('Nicole')
  expect(document.activeElement).toBe(input)
  act(() => input.blur())
  expect(pickers()[1].readOnly).toBe(true)
})

it.each([
  ['spare', ''],
  ['equipped', 'Nicole'],
] as const)(
  'previews hidden equipment and reverses the %s move in one step',
  async (id, from) => {
    const db = inventory()
    db.displayDisc.set(({ filterOption }) => ({
      filterOption: { ...filterOption, discSetKeys: ['AstralVoice'] },
    }))
    const translations = i18n.cloneInstance({ forkResourceStore: true })
    translations.addResource('en', 'common', 'inventory', 'Inventory')
    render(page(db, undefined, translations))
    const pickers = screen.getAllByRole('combobox', {
      name: 'Characters Slot 4',
    })
    fireEvent.mouseDown(pickers[from ? 0 : 1])
    const option = await screen.findByRole('option', {
      name: /Anby.*Replaces Swing Jazz/,
    })
    fireEvent.click(option)
    expect(db.discs.get(id)?.location).toBe('Anby')
    expect(db.discs.get('otherSet')?.location).toBe(from)
    const notice = screen.getByRole('alert')
    expect(notice.textContent).toContain(
      from ? 'moved from Nicole to Anby.' : 'moved to Anby.'
    )
    expect(notice.textContent).toMatch(
      from
        ? /Nicole now has Swing Jazz · Slot 4 · Lv\. 0\./
        : /Swing Jazz · Slot 4 · Lv\. 0 moved to Inventory\./
    )
    fireEvent.click(within(notice).getByRole('button', { name: 'Undo' }))
    expect(db.discs.get(id)?.location).toBe(from)
    expect(db.discs.get('otherSet')?.location).toBe('Anby')
    expect(db.chars.get('Anby')?.equippedDiscs['4']).toBe('otherSet')
    expect(db.chars.get('Nicole')?.equippedDiscs['4']).toBe('equipped')
  }
)

it('does not undo over equipment changed after the original swap', async () => {
  const db = inventory()
  render(page(db))
  fireEvent.mouseDown(
    screen.getAllByRole('combobox', { name: 'Characters Slot 4' })[1]
  )
  fireEvent.click(
    await screen.findByRole('option', { name: /Nicole.*Replaces/ })
  )
  act(() => {
    db.discs.set('equipped', { location: 'Anby' })
  })
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(screen.getByText(/Equipment changed again/)).toBeTruthy()
  expect(db.discs.get('equipped')?.location).toBe('Anby')
  expect(db.discs.get('spare')?.location).toBe('Nicole')
})

it('opens an idle duplicate picker with one click and assigns the selected agent', async () => {
  const db = inventory()
  db.discs.set('copy', db.discs.get('spare')!)
  render(page(db, <PageDiscs />))
  fireEvent.click(screen.getByText('Duplicates'))
  await screen.findByRole('dialog')
  const pickers = () =>
    screen.getAllByRole<HTMLInputElement>('combobox', {
      name: 'Characters Slot 4',
    })
  expect(pickers()).toHaveLength(2)
  expect(pickers().every((input) => input.readOnly)).toBe(true)
  fireEvent.mouseDown(pickers()[0])
  expect(document.activeElement).toBe(pickers()[0])
  fireEvent.click(await screen.findByRole('option', { name: 'Billy' }))
  expect(pickers().some((input) => input.value === 'Billy')).toBe(true)
})

it('keeps focus and adjacent controls mounted across a long scroll and updates lock and edit actions', () => {
  const db = inventory()
  for (let i = 0; i < 96; i++) db.discs.new(db.discs.get('spare')!)
  const onEdit = vi.fn()
  render(page(db, <DiscInventory onEdit={onEdit} />))
  const grid = screen.getByRole('list')
  const card = (position: number) =>
    grid.querySelector<HTMLElement>(
      `[aria-posinset="${position}"][aria-setsize="100"]`
    )
  expect(card(100)).toBeNull()
  expect(getComputedStyle(card(2)!).contain).toBe('layout style')
  const spare = within(card(2)!)
  const swatch = document.createElement('span')
  swatch.style.backgroundColor = theme.palette.info.main
  expect(getComputedStyle(spare.getByTitle('Edit Disc')).backgroundColor).toBe(
    swatch.style.backgroundColor
  )
  act(() => spare.getByRole('combobox').focus())
  const focused = document.activeElement
  const pitch =
    Number.parseFloat(grid.style.gridAutoRows) +
    Number.parseFloat(grid.style.gap)
  vi.spyOn(grid, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, -95 * pitch)
  )
  fireEvent.scroll(window)
  expect(card(100)).toBeTruthy()
  expect(card(4)).toBeNull()
  expect(card(1)).toBeTruthy()
  expect(card(3)).toBeTruthy()
  expect(document.activeElement).toBe(focused)
  fireEvent.click(spare.getByTitle('Unlocked'))
  expect(db.discs.get('spare')?.lock).toBe(true)
  expect(spare.getByRole('button', { name: 'Locked' }).title).toBe('Locked')
  fireEvent.click(spare.getByTitle('Edit Disc'))
  expect(onEdit).toHaveBeenCalledWith('spare')
})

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
  const pitch =
    Number.parseFloat(grid.style.gridAutoRows) +
    Number.parseFloat(grid.style.gap)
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
  const grid = screen.getByRole('list')
  const card = (position: number) =>
    grid.querySelector<HTMLElement>(
      `[aria-posinset="${position}"][aria-setsize="100"]`
    )
  expect(card(1)).toBeTruthy()
  const art = card(1)!.querySelector('img')!
  expect(art.getAttribute('loading')).toBe('eager')
  expect(art.getAttribute('fetchpriority')).toBe('high')
  expect(card(100)).toBeNull()
  const pitch =
    Number.parseFloat(grid.style.gridAutoRows) +
    Number.parseFloat(grid.style.gap)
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
    await screen.findByText(wengineNames_gen.TheVault, {}, { timeout: 5000 })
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

it('counts only the supplied inventory snapshot for filter badges', () => {
  const db = inventory()
  const { result } = renderHook(
    () =>
      useDiscFilterTotals({
        allDiscs: [db.discs.get('equipped')!, db.discs.get('spare')!],
        filteredIds: ['equipped'],
        slotKeys: ['4'],
      }),
    { wrapper: ({ children }) => page(db, children) }
  )
  expect(result.current.setTotal.AstralVoice).toBe('1/2')
})

it('reuses the inventory totals when the matching discs have not changed', () => {
  const db = inventory()
  const filteredIds = ['equipped']
  const { result, rerender } = renderHook(
    (excludedIds: string[] | undefined) =>
      useDiscFilterTotals({
        allDiscs: db.discs.values,
        filteredIds,
        slotKeys: ['4'],
        excludedIds,
      }),
    {
      initialProps: undefined as string[] | undefined,
      wrapper: ({ children }) => page(db, children),
    }
  )
  const totals = result.current
  expect(totals.setTotal.AstralVoice).toBe('1/3')
  rerender()
  expect(result.current).toBe(totals)
  rerender([])
  expect(result.current).toBe(totals)
})

it('updates fixed-slot and exclusion counts when a matching disc is edited', () => {
  const db = inventory()
  render(
    page(
      db,
      <DiscFilterDisplay
        disableSlotFilter
        enableExclusionFilter
        excludedIds={['equipped', 'spare', 'otherSlot']}
        filteredIds={['equipped']}
        filterOption={{ ...db.displayDisc.get().filterOption, slotKeys: ['4'] }}
        filterOptionDispatch={() => {}}
      />
    )
  )
  expect(
    screen.getByRole('button', { name: '4 1/3' }).hasAttribute('disabled')
  ).toBe(true)
  expect(screen.getByRole('button', { name: /excluded 1\/2/i })).toBeTruthy()
  expect(screen.getByRole('button', { name: /included 0\/1/i })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Locked 1/2' })).toBeTruthy()
  act(() => {
    db.discs.set('equipped', { lock: false })
  })
  expect(screen.getByRole('button', { name: 'Locked 0/1' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Unlocked 1/2' })).toBeTruthy()
  act(() => {
    db.discs.set('equipped', { slotKey: '6', location: '' })
  })
  expect(screen.getByRole('button', { name: '4 0/2' })).toBeTruthy()
  expect(screen.getByRole('button', { name: /excluded 0\/1/i })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Unlocked 0/1' })).toBeTruthy()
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

function countText(value: string) {
  return (_: string, element: Element | null) => element?.textContent === value
}

it('offers scanning and Settings import only for an empty inventory', () => {
  const db = new ZzzDatabase(1, createTestDBStorage())
  const onAdd = vi.fn()
  render(page(db, <DiscInventory onAdd={onAdd} />))
  expect(screen.getByRole('status').textContent).toBe('0 discs')
  fireEvent.click(screen.getByRole('button', { name: 'Add or scan a disc' }))
  expect(onAdd).toHaveBeenCalledOnce()
  expect(
    screen
      .getByRole('link', { name: 'Import from Settings' })
      .getAttribute('href')
  ).toBe('#/settings')
  expect(screen.queryByText('Reset filters')).toBeNull()
})

it('includes the persisted slot in active filters and clears a single remaining filter', () => {
  const db = inventory()
  db.displayDisc.set(({ filterOption }) => ({
    filterOption: {
      ...filterOption,
      slotKeys: ['4'],
      discSetKeys: ['AstralVoice'],
    },
  }))
  render(page(db))
  const slots = within(screen.getByRole('group', { name: 'Slot' }))
  expect(slots.getAllByRole('button', { pressed: true })).toHaveLength(1)
  expect(screen.getByRole('status').textContent).toBe('2 of 4 discs')
  const chip = screen
    .getAllByRole('button', { name: 'Slot 4' })
    .find((button) => !button.hasAttribute('aria-pressed'))
  fireEvent.keyUp(chip!, { key: 'Delete' })
  expect(screen.getByRole('status').textContent).toBe('3 of 4 discs')
  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(screen.getByRole('status').textContent).toBe('4 discs')
  expect(screen.queryByText('Clear all')).toBeNull()
})

it('recovers from zero matches and keeps all slots selected in both controls', async () => {
  render(page(inventory()))
  const slots = within(screen.getByRole('group', { name: 'Slot' }))
  fireEvent.click(slots.getByRole('button', { name: 'Slot 1' }))
  expect(screen.getByRole('status').textContent).toBe('0 of 4 discs')
  expect(
    screen.getByRole('heading', { name: 'No discs match these filters' })
  ).toBeTruthy()
  expect(screen.queryByText('Import from Settings')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }))
  const allSlots = slots.getAllByRole('button')
  expect(slots.getAllByRole('button', { pressed: true })).toHaveLength(
    allSlots.length
  )
  fireEvent.click(screen.getByText('More filters'))
  const drawer = within(await screen.findByRole('dialog'))
  const drawerSlots = within(drawer.getByRole('group', { name: 'Slot' }))
  expect(drawerSlots.getAllByRole('button', { pressed: true })).toHaveLength(
    allSlots.length
  )
  expect(drawer.getByText('Disc level')).toBeTruthy()
  for (const name of ['Minimum disc level', 'Maximum disc level']) {
    expect(drawer.getByRole('slider', { name })).toBeTruthy()
    expect(drawer.getByRole('spinbutton', { name })).toBeTruthy()
  }
})

it('switches from all equipped discs to specific owners and describes what is included', async () => {
  const db = inventory()
  const { container } = render(page(db))
  const bar = within(container)
  fireEvent.click(screen.getByText('More filters'))
  const drawer = within(await screen.findByRole('dialog'))
  const owners = drawer.getByRole('combobox', { name: 'Characters' })
  fireEvent.mouseDown(owners)
  fireEvent.click(await screen.findByRole('option', { name: /Nicole/ }))
  fireEvent.keyDown(owners, { key: 'Escape' })
  expect(db.displayDisc.get().filterOption).toMatchObject({
    showEquipped: false,
    showInventory: true,
    locations: ['Nicole'],
  })
  expect(bar.getByText('Unequipped + Nicole')).toBeTruthy()
  expect(bar.queryByText('Equipped hidden')).toBeNull()
  expect(bar.getByText(countText('3 of 4 discs'))).toBeTruthy()
  fireEvent.click(
    drawer.getByRole('button', { name: /All Unequipped Discs/, pressed: true })
  )
  expect(bar.getByText('Equipped by Nicole')).toBeTruthy()
  expect(bar.getByText(countText('1 of 4 discs'))).toBeTruthy()
  fireEvent.click(
    drawer.getByRole('button', { name: /All Equipped Discs/, pressed: false })
  )
  expect(bar.getByText('Equipped only')).toBeTruthy()
  expect(db.displayDisc.get().filterOption.locations).toEqual([])
})

it('shows the same matches in the inventory and drawer through empty results and reset', async () => {
  const db = inventory()
  db.displayDisc.set(({ filterOption }) => ({
    filterOption: {
      ...filterOption,
      slotKeys: ['4'],
      discSetKeys: ['AstralVoice'],
      mainStatKeys: ['hp_'],
      substats: ['crit_', 'atk_'],
      levelLow: 3,
      rarity: ['S'],
      showInventory: false,
      locked: ['locked'],
    },
  }))
  const { container } = render(page(db))
  const bar = within(container)
  const count = bar.getByText(countText('1 of 4 discs'))
  expect(within(count).getByRole('strong').textContent).toBe('1')
  expect(bar.getAllByLabelText('Edit Disc')).toHaveLength(1)
  fireEvent.click(screen.getByText('More filters'))
  const drawer = within(await screen.findByRole('dialog'))
  expect(
    drawer.getByRole('heading', { name: 'Disc Filter 1 of 4 discs' })
  ).toBeTruthy()
  expect(drawer.getByRole('button', { name: 'Astral Voice 1/3' })).toBeTruthy()
  expect(drawer.getByRole('button', { name: 'HP% 1/3' })).toBeTruthy()
  expect(drawer.getByRole('button', { name: 'CRIT Rate% 1/3' })).toBeTruthy()
  expect(drawer.getByRole('button', { name: 'ATK% 1/4' })).toBeTruthy()
  expect(drawer.getByRole('button', { name: 'S 1/3' })).toBeTruthy()
  expect(drawer.getByRole('button', { name: '4 1/3' })).toBeTruthy()
  expect(drawer.getByRole('button', { name: 'Locked 1/2' })).toBeTruthy()
  fireEvent.click(
    drawer.getByRole('button', { name: 'All Equipped Discs 1/2' })
  )
  expect(await bar.findByText(countText('0 of 4 discs'))).toBeTruthy()
  expect(
    drawer.getByRole('heading', { name: 'Disc Filter 0 of 4 discs' })
  ).toBeTruthy()
  expect(bar.queryAllByLabelText('Edit Disc')).toHaveLength(0)
  fireEvent.click(drawer.getByText('Reset'))
  expect(await bar.findAllByLabelText('Edit Disc')).toHaveLength(4)
  expect(drawer.getByRole('button', { name: 'S 3' })).toBeTruthy()
})

it('opens a set popover with current counts and refreshes it as locks change', async () => {
  const db = inventory()
  db.displayDisc.set(({ filterOption }) => ({
    filterOption: { ...filterOption, locked: ['locked'] },
  }))
  render(page(db))
  act(() => {
    db.discs.set('spare', { lock: true })
  })
  fireEvent.click(screen.getByRole('button', { name: 'Set' }))
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Disc Sets' }))
  expect(
    await screen.findByRole('option', { name: /Astral Voice 2\/3/ })
  ).toBeTruthy()
  act(() => {
    db.discs.set('equipped', { lock: false })
  })
  expect(
    await screen.findByRole('option', { name: /Astral Voice 1\/3/ })
  ).toBeTruthy()
})

it('refreshes the drawer after editing a disc and switching databases with overlapping IDs', async () => {
  const db = inventory()
  const { container, rerender } = render(page(db))
  const bar = within(container)
  fireEvent.click(screen.getByText('More filters'))
  const drawer = within(await screen.findByRole('dialog'))
  fireEvent.click(drawer.getByRole('button', { name: 'Locked 2' }))
  expect(await bar.findByText(countText('2 of 4 discs'))).toBeTruthy()
  fireEvent.click(drawer.getByLabelText('Close'))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  act(() => {
    db.discs.set('equipped', { lock: false })
  })
  expect(await bar.findByText(countText('1 of 4 discs'))).toBeTruthy()
  fireEvent.click(screen.getByText('More filters'))
  const reopened = within(await screen.findByRole('dialog'))
  expect(
    reopened.getByRole('heading', { name: 'Disc Filter 1 of 4 discs' })
  ).toBeTruthy()
  expect(reopened.getByRole('button', { name: 'Unlocked 0/3' })).toBeTruthy()

  const other = new ZzzDatabase(2, createTestDBStorage())
  other.discs.set('equipped', db.discs.get('equipped')!)
  other.discs.set('otherSlot', db.discs.get('otherSlot')!)
  other.displayDisc.set(({ filterOption }) => ({
    filterOption: { ...filterOption, slotKeys: ['4'] },
  }))
  rerender(page(other))
  expect(await bar.findByText(countText('1 of 2 discs'))).toBeTruthy()
  expect(bar.getAllByLabelText('Edit Disc')).toHaveLength(1)
  expect(
    reopened.getByRole('heading', { name: 'Disc Filter 1 of 2 discs' })
  ).toBeTruthy()
  expect(reopened.getByRole('button', { name: 'A 0/1' })).toBeTruthy()
  expect(reopened.getByRole('button', { name: 'Unlocked 1/2' })).toBeTruthy()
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

describe('Disc order', () => {
  type SortedDisc = Pick<IDisc, 'setKey' | 'slotKey' | 'level'>
  const newDisc = (sorted: SortedDisc): IDisc => ({
    ...sorted,
    rarity: 'S',
    mainStatKey: discSlotToMainStatKeys[sorted.slotKey][0],
    substats: [],
    location: '',
    lock: false,
    trash: false,
  })
  const mixed: Record<string, SortedDisc> = {
    zzz_disc_0: { setKey: 'SwingJazz', slotKey: '4', level: 0 },
    zzz_disc_1: { setKey: 'AstralVoice', slotKey: '6', level: 9 },
    zzz_disc_2: { setKey: 'SwingJazz', slotKey: '1', level: 15 },
    zzz_disc_3: { setKey: 'PufferElectro', slotKey: '2', level: 12 },
  }
  function savedDiscs() {
    const storage = new SandboxStorage()
    const db = new ZzzDatabase(1, storage)
    for (const [id, sorted] of Object.entries(mixed))
      db.discs.set(id, newDisc(sorted))
    return { db, storage }
  }
  /** Each visible disc as "set name, slot, level", in the shown order. */
  const shown = () =>
    screen.getAllByRole('listitem').map((card) => {
      const [, level, name, slot] =
        /^Level (\d+)Rank S(.+)Slot (\d)/.exec(card.textContent!) ?? []
      return `${name} ${slot} Lv${level}`
    })
  const sortGroup = () => within(screen.getByRole('group', { name: 'Sort by' }))
  async function sortBy(from: string, to: string) {
    fireEvent.click(sortGroup().getByRole('button', { name: from }))
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: to }))
    })
  }
  const reverse = () =>
    fireEvent.click(
      sortGroup().getByRole('button', { name: /^(Ascending|Descending)$/ })
    )

  it('shows the highest level first and reverses it', () => {
    render(page(savedDiscs().db))
    const byLevel = [
      'Swing Jazz 1 Lv15',
      'Puffer Electro 2 Lv12',
      'Astral Voice 6 Lv9',
      'Swing Jazz 4 Lv0',
    ]
    expect(shown()).toEqual(byLevel)
    reverse()
    expect(shown()).toEqual([...byLevel].reverse())
  })

  it('sorts by slot and by set in both directions', async () => {
    render(page(savedDiscs().db))
    await sortBy('Level', 'Slot')
    const bySlot = [
      'Astral Voice 6 Lv9',
      'Swing Jazz 4 Lv0',
      'Puffer Electro 2 Lv12',
      'Swing Jazz 1 Lv15',
    ]
    expect(shown()).toEqual(bySlot)
    reverse()
    expect(shown()).toEqual([...bySlot].reverse())
    await sortBy('Slot', 'Set')
    // Two discs of the same set stay ordered by level in both directions.
    expect(shown()).toEqual([
      'Astral Voice 6 Lv9',
      'Puffer Electro 2 Lv12',
      'Swing Jazz 1 Lv15',
      'Swing Jazz 4 Lv0',
    ])
    reverse()
    expect(shown()).toEqual([
      'Swing Jazz 1 Lv15',
      'Swing Jazz 4 Lv0',
      'Puffer Electro 2 Lv12',
      'Astral Voice 6 Lv9',
    ])
  })

  it('keeps equal discs in the same order, whatever the inventory order is', () => {
    const equal: [id: string, SortedDisc, LocationKey][] = [
      [
        'zzz_disc_10',
        { setKey: 'AstralVoice', slotKey: '1', level: 9 },
        'Anby',
      ],
      ['zzz_disc_1', { setKey: 'SwingJazz', slotKey: '1', level: 9 }, 'Billy'],
      ['zzz_disc_3', { setKey: 'AstralVoice', slotKey: '2', level: 9 }, 'Ben'],
      [
        'zzz_disc_2',
        { setKey: 'AstralVoice', slotKey: '1', level: 9 },
        'Nicole',
      ],
    ]
    const owners = () =>
      screen
        .getAllByRole<HTMLInputElement>('combobox')
        .map((input) => input.value)
    for (const inventory of [equal, [...equal].reverse()]) {
      const db = new ZzzDatabase(1, createTestDBStorage())
      for (const [id, sorted, location] of inventory)
        db.discs.set(id, { ...newDisc(sorted), location })
      const { unmount } = render(page(db))
      expect(owners()).toEqual(['Nicole', 'Anby', 'Ben', 'Billy'])
      reverse()
      expect(owners()).toEqual(['Nicole', 'Anby', 'Ben', 'Billy'])
      unmount()
    }
  })

  it('remembers the order after a reload and when the filters are reset', async () => {
    const { db, storage } = savedDiscs()
    const { unmount } = render(page(db))
    await sortBy('Level', 'Slot')
    reverse()
    unmount()

    render(page(new ZzzDatabase(1, storage)))
    const bySlot = [
      'Swing Jazz 1 Lv15',
      'Puffer Electro 2 Lv12',
      'Swing Jazz 4 Lv0',
      'Astral Voice 6 Lv9',
    ]
    expect(shown()).toEqual(bySlot)
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Slot' })).getByRole('button', {
        name: 'Slot 3',
      })
    )
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }))
    expect(shown()).toEqual(bySlot)
  })

  it('orders sets by their name in the chosen language', async () => {
    const translations = i18n.cloneInstance({ forkResourceStore: true })
    translations.addResourceBundle('de', 'disc', disc)
    translations.addResourceBundle('de', 'discNames_gen', {
      ...discNames_gen,
      SwingJazz: 'Ähnlich',
    })
    const { db } = savedDiscs()
    db.displayDisc.set({ sortType: 'set', ascending: true })
    render(page(db, undefined, translations))
    expect(shown()[0]).toBe('Astral Voice 6 Lv9')
    await act(async () => {
      await translations.changeLanguage('de')
    })
    expect(shown()).toEqual([
      'Ähnlich 1 Lv15',
      'Ähnlich 4 Lv0',
      'Astral Voice 6 Lv9',
      'Puffer Electro 2 Lv12',
    ])
  })

  it('shows the last disc added in the editor first under Newest, and discs without a date last', async () => {
    const { db, storage } = savedDiscs()
    vi.useFakeTimers({ toFake: ['Date'] })
    onTestFinished(() => {
      vi.useRealTimers()
    })
    async function addInEditor(date: string, added: Partial<ICachedDisc>) {
      vi.setSystemTime(date)
      const { unmount } = render(
        page(
          db,
          <DiscEditorSnackbarProvider>
            <DiscEditor show disc={added} onShow={vi.fn()} onClose={vi.fn()} />
          </DiscEditorSnackbarProvider>
        )
      )
      await act(() => vi.dynamicImportSettled())
      fireEvent.click(await screen.findByRole('button', { name: 'Add Disc' }))
      unmount()
    }
    const substats = (['pen', 'def', 'atk'] as const).map((key) => ({
      key,
      upgrades: 1,
    }))
    const chaos = newDisc({ setKey: 'ChaosJazz', slotKey: '4', level: 0 })
    const punk = newDisc({ setKey: 'ProtoPunk', slotKey: '5', level: 0 })
    await addInEditor('2026-12-01', { ...chaos, substats })
    await addInEditor('2026-12-02', { ...punk, substats })
    // A copy is a new disc, so it doesn't have the date of the original.
    const original = db.discs.values.find((d) => d.setKey === 'ChaosJazz')!
    await addInEditor('2026-12-03', { ...original, id: 'removed' })

    const dated = ['Chaos Jazz 4 Lv0', 'Proto Punk 5 Lv0', 'Chaos Jazz 4 Lv0']
    const undated = [
      'Swing Jazz 1 Lv15',
      'Puffer Electro 2 Lv12',
      'Astral Voice 6 Lv9',
      'Swing Jazz 4 Lv0',
    ]
    const { unmount } = render(page(db))
    await sortBy('Level', 'Newest')
    expect(shown()).toEqual([...dated, ...undated])
    unmount()

    render(page(new ZzzDatabase(1, storage)))
    expect(shown()).toEqual([...dated, ...undated])
    reverse()
    expect(shown()).toEqual([...undated, ...dated])
  })

  it('groups the new discs of an upload and of a Live Import update under Newest', async () => {
    await loadLiveImport()
    const db = new ZzzDatabase(1, createTestDBStorage())
    vi.useFakeTimers({ toFake: ['Date'] })
    onTestFinished(() => {
      vi.useRealTimers()
    })
    // Live Import only takes discs that the game can have.
    const [undated, chaos, punk, disco, soul] = (
      [
        { setKey: 'SwingJazz', slotKey: '1', level: 3 },
        { setKey: 'ChaosJazz', slotKey: '4', level: 0 },
        { setKey: 'ProtoPunk', slotKey: '5', level: 3 },
        { setKey: 'ShockstarDisco', slotKey: '4', level: 0 },
        { setKey: 'SoulRock', slotKey: '6', level: 3 },
      ] as const
    ).map((sorted) => ({
      ...newDisc(sorted),
      substats: (['pen', 'def', 'atk', 'anomProf'] as const).map((key) => ({
        key,
        upgrades: 1,
      })),
    }))
    db.discs.set('zzz_disc_0', undated)
    vi.setSystemTime('2026-12-01')
    importZOOD(
      db,
      {
        format: 'ZOD',
        source: 'Scanner',
        version: 1,
        discs: [chaos, punk],
      } as Parameters<typeof importZOOD>[1],
      true,
      false
    )
    vi.setSystemTime('2026-12-02')
    const update = {
      protocolVersion: 1,
      type: 'snapshot',
      runId: 'run-1',
      captureSession: 1,
      seq: 1,
      account: {
        status: 'verified',
        id: 'America:10000001',
        region: 'America',
        uid: 10000001,
      },
      agents: [],
      discs: [undated, chaos, punk, disco, soul].map((row, i) => ({
        ...row,
        id: `disc:${i + 1}`,
      })),
      wengines: [],
    }
    const review = db.liveImport.preview(update, 'auto')
    if (typeof review === 'string') throw Error(review)
    expect(db.liveImport.apply(update, review)).toBe('applied')

    db.displayDisc.set({ sortType: 'newest' })
    render(page(db))
    expect(shown()).toEqual([
      'Soul Rock 6 Lv3',
      'Shockstar Disco 4 Lv0',
      'Proto Punk 5 Lv3',
      'Chaos Jazz 4 Lv0',
      'Swing Jazz 1 Lv3',
    ])
  })

  it('starts at the first disc in a new order, but not when a disc is added or changed', async () => {
    const { db } = savedDiscs()
    const scrollTo = vi.spyOn(window, 'scrollTo').mockReturnValue()
    const scrollY = vi.spyOn(window, 'scrollY', 'get').mockReturnValue(1200)
    try {
      render(page(db))
      act(() => {
        db.discs.new(newDisc({ setKey: 'ChaosJazz', slotKey: '5', level: 13 }))
        db.discs.set('zzz_disc_2', { level: 10 })
      })
      expect(shown()).toEqual([
        'Chaos Jazz 5 Lv13',
        'Puffer Electro 2 Lv12',
        'Swing Jazz 1 Lv10',
        'Astral Voice 6 Lv9',
        'Swing Jazz 4 Lv0',
      ])
      expect(scrollTo).not.toHaveBeenCalled()
      reverse()
      expect(scrollTo.mock.calls).toEqual([[0, 0]])
      await sortBy('Level', 'Slot')
      expect(scrollTo).toHaveBeenCalledTimes(2)
    } finally {
      scrollTo.mockRestore()
      scrollY.mockRestore()
    }
  })

  it('returns focus to an edited disc without scrolling to its new place', async () => {
    const { db } = savedDiscs()
    render(page(db, <PageDiscs />))
    const edit = (
      await screen.findAllByRole('button', { name: 'Edit Disc' })
    )[3]
    act(() => edit.focus())
    fireEvent.click(edit)
    await act(() => vi.dynamicImportSettled())
    const editor = within(
      await screen.findByRole('dialog', {}, { timeout: 10000 })
    )
    act(() => {
      db.discs.set('zzz_disc_0', { level: 15 })
    })
    const focus = vi.spyOn(edit, 'focus')
    await act(async () => {
      fireEvent.click(editor.getByRole('button', { name: 'Close disc editor' }))
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(shown()[1]).toBe('Swing Jazz 4 Lv15')
    expect(document.activeElement).toBe(edit)
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]])
  }, 20000)
})
