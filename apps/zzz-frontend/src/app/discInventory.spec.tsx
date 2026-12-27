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
  importZOOD,
  loadLiveImport,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import { useInventoryDiscs } from '@genshin-optimizer/zzz/db-ui'
import PageDiscs from '@genshin-optimizer/zzz/page-discs'
import { theme } from '@genshin-optimizer/zzz/theme'
import {
  CompactDiscCard,
  DiscFilterPanel,
  DiscInventory,
  useDiscFilterTotals,
} from '@genshin-optimizer/zzz/ui/disc'
import {
  DiscEditor,
  DiscEditorSnackbarProvider,
} from '@genshin-optimizer/zzz/ui/disc-editor'
// The editor imports its body on demand. Load it before the tests start.
import '@genshin-optimizer/zzz/ui/disc-editor-body'
import type { IDisc } from '@genshin-optimizer/zzz/schema'
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import discNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/discNames_gen.json'
import disc from '../../../../libs/zzz/localization/assets/locales/en/disc.json'
import { i18n, inventoryGrid, page, rowPitch } from './inventoryTestUtils'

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
  const picker = await screen.findByRole('button', { name: 'Substat 4' })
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
})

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

const discOwners = () =>
  screen.getAllByRole<HTMLInputElement>('combobox').map((input) => input.value)
const slot4Pickers = () =>
  screen.getAllByRole<HTMLInputElement>('combobox', {
    name: 'Characters Slot 4',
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
  expect(discOwners()).toEqual(['Nicole', 'Inventory', 'Inventory', 'Anby'])
  await act(async () => {
    await translations.changeLanguage('ja')
  })
  expect(discOwners()).toEqual(['ニコ', '所持品', '所持品', 'アンビー'])
})

it('activates only the focused picker and equips a disc from the keyboard', () => {
  const db = inventory()
  render(page(db))
  expect(slot4Pickers().every((input) => input.readOnly)).toBe(true)
  act(() => slot4Pickers()[1].focus())
  const input = slot4Pickers()[1]
  expect(document.activeElement).toBe(input)
  expect(input.readOnly).toBe(false)
  expect(input.selectionStart).toBe(0)
  expect(input.selectionEnd).toBe(input.value.length)
  expect(slot4Pickers()[0].readOnly).toBe(true)
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  expect(input.getAttribute('aria-expanded')).toBe('true')
  fireEvent.change(input, { target: { value: 'nicole' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(db.discs.get('spare')?.location).toBe('Nicole')
  expect(document.activeElement).toBe(input)
  act(() => input.blur())
  expect(slot4Pickers()[1].readOnly).toBe(true)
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
    fireEvent.mouseDown(slot4Pickers()[from ? 0 : 1])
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
  fireEvent.mouseDown(slot4Pickers()[1])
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
  expect(slot4Pickers()).toHaveLength(2)
  expect(slot4Pickers().every((input) => input.readOnly)).toBe(true)
  fireEvent.mouseDown(slot4Pickers()[0])
  expect(document.activeElement).toBe(slot4Pickers()[0])
  fireEvent.click(await screen.findByRole('option', { name: 'Billy' }))
  expect(slot4Pickers().some((input) => input.value === 'Billy')).toBe(true)
})

it('keeps focus and adjacent controls mounted across a long scroll and updates lock and edit actions', () => {
  const db = inventory()
  for (let i = 0; i < 96; i++) db.discs.new(db.discs.get('spare')!)
  const onEdit = vi.fn()
  render(page(db, <DiscInventory onEdit={onEdit} />))
  const { grid, card } = inventoryGrid()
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
  const pitch = rowPitch(grid)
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

it('reuses the inventory totals when the matching discs have not changed', () => {
  const db = inventory()
  const filteredIds = ['equipped']
  const { result, rerender } = renderHook(
    () =>
      useDiscFilterTotals({
        allDiscs: db.discs.values,
        filteredIds,
        slotKeys: ['4'],
      }),
    {
      wrapper: ({ children }) => page(db, children),
    }
  )
  const totals = result.current
  expect(totals.setTotal.AstralVoice).toBe('1/3')
  rerender()
  expect(result.current).toBe(totals)
})

it('updates fixed-slot counts when a matching disc is edited', () => {
  const db = inventory()
  function Filters() {
    return (
      <DiscFilterPanel
        allDiscs={useInventoryDiscs()}
        disableSlotFilter
        filteredIds={['equipped']}
        filterOption={{ ...db.displayDisc.get().filterOption, slotKeys: ['4'] }}
        filterOptionDispatch={() => {}}
      />
    )
  }
  render(page(db, <Filters />))
  expect(
    screen.getByRole('button', { name: '4 1/3' }).hasAttribute('disabled')
  ).toBe(true)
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
  expect(screen.getByRole('button', { name: 'Unlocked 0/1' })).toBeTruthy()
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

it('orders the owner filter in the app language and still finds original names', async () => {
  const translations = i18n.cloneInstance({
    forkResourceStore: true,
    fallbackLng: 'en',
  })
  translations.addResources('sv', 'ui', { moreFilters: 'More filters' })
  translations.addResourceBundle('sv', 'disc', disc)
  translations.addResources('sv', 'charNames_gen', {
    Anby: 'Älg',
    Nicole: 'Zebra',
  })
  await translations.changeLanguage('sv')
  render(page(inventory(), undefined, translations))
  fireEvent.click(screen.getByText('More filters'))
  const drawer = within(await screen.findByRole('dialog'))
  const owners = drawer.getByRole('combobox', { name: 'Characters' })
  act(() => owners.focus())
  fireEvent.mouseDown(owners)
  const options = await screen.findAllByRole('option')
  expect(options.map((row) => row.textContent)).toEqual([
    expect.stringContaining('Zebra'),
    expect.stringContaining('Älg'),
  ])
  fireEvent.change(owners, { target: { value: 'anby' } })
  expect((await screen.findByRole('option')).textContent).toContain('Älg')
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
    for (const inventory of [equal, [...equal].reverse()]) {
      const db = new ZzzDatabase(1, createTestDBStorage())
      for (const [id, sorted, location] of inventory)
        db.discs.set(id, { ...newDisc(sorted), location })
      const { unmount } = render(page(db))
      expect(discOwners()).toEqual(['Nicole', 'Anby', 'Ben', 'Billy'])
      reverse()
      expect(discOwners()).toEqual(['Nicole', 'Anby', 'Ben', 'Billy'])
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
      },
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
    const editor = within(await screen.findByRole('dialog'))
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
  })
})
