import { createTestDBStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import PageCharacter from '@genshin-optimizer/zzz/page-characters'
import { theme } from '@genshin-optimizer/zzz/theme'
import { getContrastRatio, ThemeProvider } from '@mui/material'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import page_characters from '../../../../libs/zzz/localization/assets/locales/en/page_characters.json'
import page_wengine from '../../../../libs/zzz/localization/assets/locales/en/page_wengine.json'
import sheet from '../../../../libs/zzz/localization/assets/locales/en/sheet.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'

const i18n = createInstance()
beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    resources: {
      en: { charNames_gen, page_characters, page_wengine, sheet, ui },
    },
  })
})

function renderRoster(width = 1440) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width')
      ? width <= Number(query.match(/[\d.]+/)?.[0])
      : width >= Number(query.match(/[\d.]+/)?.[0]),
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
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  const database = new ZzzDatabase(1, createTestDBStorage())
  database.chars.getOrCreate('Anby')
  render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <DatabaseContext.Provider
          value={{ database, databases: [database], setDatabase: () => {} }}
        >
          <MemoryRouter initialEntries={['/characters']}>
            <PageCharacter />
          </MemoryRouter>
        </DatabaseContext.Provider>
      </ThemeProvider>
    </I18nextProvider>
  )
}

it('names roster filters and announces their counts and selected options', () => {
  renderRoster()
  const specialty = within(screen.getByRole('group', { name: 'Specialty' }))
  const attribute = within(screen.getByRole('group', { name: 'Attribute' }))
  const rank = within(screen.getByRole('group', { name: 'Rank' }))
  expect(
    attribute.getByRole('button', { name: 'Electric, 1', pressed: true })
  ).toBeTruthy()
  expect(
    rank.getByRole('button', { name: 'Rank A, 1', pressed: true })
  ).toBeTruthy()
  fireEvent.click(
    specialty.getByRole('button', { name: 'Stun, 1', pressed: true })
  )
  expect(
    specialty.getByRole('button', { name: 'Armorer, 0', pressed: false })
  ).toBeTruthy()
})

it('keeps the count on a readable solid surface whether selected or not', () => {
  renderRoster()
  const specialty = within(screen.getByRole('group', { name: 'Specialty' }))
  const checkCount = (pressed: boolean) => {
    const option = specialty.getByRole('button', { name: 'Stun, 1', pressed })
    let surface = within(option).getByText('1')
    while (
      surface !== option &&
      getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)'
    )
      surface = surface.parentElement!
    const { color, backgroundColor } = getComputedStyle(surface)
    expect(backgroundColor).toMatch(/^rgb\(/)
    expect(getContrastRatio(color, backgroundColor)).toBeGreaterThanOrEqual(4.5)
  }
  checkCount(true)
  fireEvent.click(specialty.getByRole('button', { name: 'Armorer, 0' }))
  checkCount(false)
})

it('keeps sort, Add and the full filter drawer operable on a narrow roster', async () => {
  renderRoster(320)
  expect(screen.getByRole('textbox', { name: 'Character Name' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Add Character' })).toBeTruthy()
  const sort = screen.getByRole('button', { name: 'Descending' })
  expect(sort.textContent).toBe('')
  fireEvent.click(sort)
  expect(screen.getByRole('button', { name: 'Ascending' })).toBe(sort)
  const more = screen.getByRole('button', { name: 'More filters' })
  fireEvent.click(more)
  const drawer = within(screen.getByRole('dialog', { name: 'Filters' }))
  expect(drawer.getByRole('button', { name: 'Lumiflux, 0' })).toBeTruthy()
  expect(drawer.getByRole('button', { name: 'Rank A, 1' })).toBeTruthy()
  expect(drawer.getByRole('button', { name: 'Rank S, 0' })).toBeTruthy()
  fireEvent.click(drawer.getByRole('button', { name: 'Armorer, 0' }))
  expect(
    drawer.getByRole('button', { name: 'Stun, 1', pressed: false })
  ).toBeTruthy()
  fireEvent.keyDown(drawer.getByRole('button', { name: 'Close' }), {
    key: 'Escape',
  })
  expect(await screen.findByRole('button', { name: 'More filters' })).toBe(more)
  expect(document.activeElement).toBe(more)
})

it('keeps picker search and compact sorting available after filtering in the drawer', async () => {
  renderRoster(360)
  fireEvent.click(screen.getByRole('button', { name: 'Add Character' }))
  const search = await screen.findByRole('textbox', { name: 'Character Name' })
  const sort = screen.getByRole('button', { name: 'Descending' })
  expect(sort.textContent).toBe('')
  fireEvent.click(sort)
  expect(screen.getByRole('button', { name: 'Ascending' })).toBe(sort)
  fireEvent.click(screen.getByRole('button', { name: 'More filters' }))
  const drawer = within(screen.getByRole('dialog', { name: 'Filters' }))
  const specialty = within(drawer.getByRole('group', { name: 'Specialty' }))
  const attribute = within(drawer.getByRole('group', { name: 'Attribute' }))
  expect(
    attribute.getByRole('button', { name: /^Electric, \d+/, pressed: true })
  ).toBeTruthy()
  fireEvent.click(specialty.getByRole('button', { name: /^Armorer, \d+/ }))
  expect(
    specialty.getByRole('button', { name: /^Stun, \d+/, pressed: false })
  ).toBeTruthy()
  fireEvent.click(drawer.getByRole('button', { name: 'Close' }))
  expect(await screen.findByRole('textbox', { name: 'Character Name' })).toBe(
    search
  )
  expect(screen.getByRole('button', { name: 'Ascending' })).toBe(sort)
})

it('lets the keyboard leave the sort menu without closing the character picker', async () => {
  renderRoster(390)
  fireEvent.click(screen.getByRole('button', { name: 'Add Character' }))
  const sortBy = await screen.findByRole('button', { name: 'Level' })
  act(() => sortBy.focus())
  fireEvent.click(sortBy)
  const menu = await screen.findByRole('menu')
  expect(menu.contains(document.activeElement)).toBe(true)
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  expect(document.activeElement).toBe(sortBy)
  expect(screen.getByRole('textbox', { name: 'Character Name' })).toBeTruthy()
})
