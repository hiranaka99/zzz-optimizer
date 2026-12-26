import { createTestDBStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import PageDiscs from '@genshin-optimizer/zzz/page-discs'
import type { IDisc } from '@genshin-optimizer/zzz/schema'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import discNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/discNames_gen.json'
import disc from '../../../../libs/zzz/localization/assets/locales/en/disc.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'

const i18n = createInstance()
beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    resources: {
      en: {
        disc,
        discNames_gen,
        ui,
        common: { inventory: 'Inventory' },
        charNames_gen: { Nicole: 'Nicole' },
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

// Same fixture as the inventory tests, including its equipped copy.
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

async function openDuplicates(database: ZzzDatabase) {
  render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <DatabaseContext.Provider
          value={{ database, databases: [database], setDatabase: () => {} }}
        >
          <PageDiscs />
        </DatabaseContext.Provider>
      </ThemeProvider>
    </I18nextProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Duplicates' }))
  // The first click imports the dialog. Settling that inside act also skips
  // React's 300 ms delay before it replaces a Suspense fallback.
  await act(() => vi.dynamicImportSettled())
  return within(await screen.findByRole('dialog', { name: 'Duplicate discs' }))
}

it('shows each saved copy once with its own owner, lock, edit action and named stats', async () => {
  const db = new ZzzDatabase(1, createTestDBStorage())
  db.discs.set('first', base)
  db.discs.set('equipped', { ...base, location: 'Nicole', lock: true })
  db.discs.set('last', base)
  db.discs.set('differentOrder', {
    ...base,
    substats: [...base.substats].reverse(),
  })
  db.discs.set('upgrade', {
    ...base,
    level: 3,
    substats: [...base.substats, { key: 'pen', upgrades: 1 }],
  })
  const modal = await openDuplicates(db)
  expect(
    modal.getByRole('heading', { name: /Astral Voice · Slot 4 · 3 copies/ })
  ).toBeTruthy()
  expect(modal.getAllByRole('listitem')).toHaveLength(3)
  expect(modal.getAllByRole('button', { name: 'Edit Disc' })).toHaveLength(3)
  const copy = within(modal.getAllByRole('listitem')[1])
  expect(copy.getByRole('heading', { name: 'Copy 2' })).toBeTruthy()
  expect(copy.getByRole('button', { name: /Rank S Astral Voice/ })).toBeTruthy()
  expect(copy.getByRole<HTMLInputElement>('combobox').value).toBe('Nicole')
  expect(copy.getAllByRole('term').map((el) => el.textContent)).toEqual([
    'ATK',
    'DEF',
    'CRIT Rate',
  ])
  expect(copy.getAllByRole('definition')).toHaveLength(3)
  fireEvent.click(copy.getByRole('button', { name: 'Locked', pressed: true }))
  expect(db.discs.get('equipped')?.lock).toBe(false)
  act(() => {
    db.discs.set('equipped', { location: '' })
  })
  expect(modal.getAllByRole('listitem')[1]).toBe(
    copy.getByRole('combobox').closest('li')
  )
  act(() => {
    db.discs.remove('first')
  })
  expect(modal.getByRole('heading', { name: /2 copies/ })).toBeTruthy()
  act(() => {
    db.discs.set('last', { setKey: 'SwingJazz' })
  })
  expect(modal.getByText(disc.noDupAlert)).toBeTruthy()
  fireEvent.click(modal.getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('windows a large duplicate group while keeping the final copy reachable', async () => {
  const db = new ZzzDatabase(1, createTestDBStorage())
  for (let i = 0; i < 48; i++) db.discs.new(base)
  const modal = await openDuplicates(db)
  expect(modal.getAllByRole('listitem').length).toBeLessThan(48)
  expect(modal.getByRole('heading', { name: 'Copy 1' })).toBeTruthy()
  const scroller = modal.getByRole('region', { name: 'Duplicate discs' })
  fireEvent.scroll(scroller, { target: { scrollTop: 100000 } })
  expect(modal.getByRole('heading', { name: 'Copy 48' })).toBeTruthy()
  expect(modal.queryByRole('heading', { name: 'Copy 1' })).toBeNull()
})

it('keeps focus and tab neighbors mounted when scrolling to another duplicate group', async () => {
  const db = new ZzzDatabase(1, createTestDBStorage())
  for (let i = 0; i < 30; i++) db.discs.new(base)
  for (let i = 0; i < 30; i++) db.discs.new({ ...base, setKey: 'SwingJazz' })
  const modal = await openDuplicates(db)
  const edit = modal.getAllByRole('button', { name: 'Edit Disc' })[1]
  act(() => edit.focus())
  const scroller = modal.getByRole('region', { name: 'Duplicate discs' })
  fireEvent.scroll(scroller, { target: { scrollTop: 100000 } })
  expect(document.activeElement).toBe(edit)
  expect(modal.getByRole('heading', { name: 'Copy 1' })).toBeTruthy()
  expect(modal.getByRole('heading', { name: 'Copy 3' })).toBeTruthy()
  expect(
    modal.getByRole('heading', { name: /Swing Jazz · Slot 4 · 30 copies/ })
  ).toBeTruthy()
})

it('merges comparison rows linked by partial substats and keeps unrelated groups separate', async () => {
  const db = new ZzzDatabase(1, createTestDBStorage())
  db.discs.set('first', base)
  db.discs.set('partial', { ...base, substats: base.substats.slice(0, 2) })
  db.discs.set('last', base)
  db.discs.set('other', { ...base, setKey: 'SwingJazz' })
  db.discs.set('otherCopy', { ...base, setKey: 'SwingJazz' })
  const modal = await openDuplicates(db)
  expect(modal.getAllByRole('list')).toHaveLength(2)
  expect(
    modal.getByRole('heading', { name: /Astral Voice · Slot 4 · 3 copies/ })
  ).toBeTruthy()
  expect(
    modal.getByRole('heading', { name: /Swing Jazz · Slot 4 · 2 copies/ })
  ).toBeTruthy()
  expect(modal.getAllByRole('listitem')).toHaveLength(5)
})
