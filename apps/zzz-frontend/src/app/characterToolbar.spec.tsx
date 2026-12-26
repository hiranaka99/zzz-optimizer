import { createTestDBStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { getContrastRatio } from '@mui/material'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderRoster } from './characterTestUtils'

function renderAnby(width = 1440) {
  const database = new ZzzDatabase(1, createTestDBStorage())
  database.chars.getOrCreate('Anby')
  renderRoster(database, { width })
}

it('names roster filters and announces their counts and selected options', () => {
  // Anby's rank, attribute and specialty:
  // libs/zzz/stats/Data/Characters/Anby.json.
  renderAnby()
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
  renderAnby()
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
  renderAnby(320)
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
  expect(drawer.getByRole('status').textContent).toBe('0 of 1 agent')
  expect(
    drawer.getByRole('button', { name: 'Stun, 1', pressed: false })
  ).toBeTruthy()
  fireEvent.keyDown(drawer.getByRole('button', { name: 'Close' }), {
    key: 'Escape',
  })
  expect(await screen.findByRole('button', { name: 'More filters 1' })).toBe(
    more
  )
  expect(document.activeElement).toBe(more)
  fireEvent.click(more)
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
  expect(screen.getByRole('status').textContent).toBe('1 agent')
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(await screen.findByRole('button', { name: 'More filters' })).toBe(more)
  expect(screen.getByRole('button', { name: 'Ascending' })).toBe(sort)
})

it('keeps picker search and compact sorting available after filtering in the drawer', async () => {
  renderAnby(360)
  fireEvent.click(screen.getByRole('button', { name: 'Add Character' }))
  const search = await screen.findByRole('textbox', { name: 'Character Name' })
  // libs/zzz/stats/Data/Characters/{Anby,Soldier0Anby}.json:3–5
  fireEvent.change(search, { target: { value: 'Anby' } })
  const sort = screen.getByRole('button', { name: 'Descending' })
  expect(sort.textContent).toBe('')
  fireEvent.click(sort)
  expect(screen.getByRole('button', { name: 'Ascending' })).toBe(sort)
  fireEvent.click(screen.getByRole('button', { name: 'More filters' }))
  const drawer = within(screen.getByRole('dialog', { name: 'Filters' }))
  const specialty = within(drawer.getByRole('group', { name: 'Specialty' }))
  const status = drawer.getByRole('status')
  expect(status.textContent).toMatch(/^2 of \d+ catalog agents$/)
  const attribute = within(drawer.getByRole('group', { name: 'Attribute' }))
  expect(
    attribute.getByRole('button', { name: /^Electric, \d+/, pressed: true })
  ).toBeTruthy()
  fireEvent.click(specialty.getByRole('button', { name: /^Armorer, \d+/ }))
  expect(status.textContent).toMatch(/^0 of \d+ catalog agents$/)
  expect(
    specialty.getByRole('button', { name: /^Stun, \d+/, pressed: false })
  ).toBeTruthy()
  fireEvent.click(drawer.getByRole('button', { name: 'Reset' }))
  expect(status.textContent).toMatch(/^2 of \d+ catalog agents$/)
  fireEvent.click(drawer.getByRole('button', { name: 'Close' }))
  expect(await screen.findByRole('textbox', { name: 'Character Name' })).toBe(
    search
  )
  expect(search).toHaveProperty('value', 'Anby')
  expect(screen.getByRole('button', { name: 'More filters' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Ascending' })).toBe(sort)
})

it('lets the keyboard leave the sort menu without closing the character picker', async () => {
  renderAnby(390)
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
