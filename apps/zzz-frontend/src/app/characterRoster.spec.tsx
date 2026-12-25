import { SandboxStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { act, fireEvent, screen, within } from '@testing-library/react'
import { renderRoster } from './characterTestUtils'

it('repairs saved targets when opening Characters without opening the editor', async () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  db.chars.getOrCreate('Claret')
  db.teams.getOrCreate('Claret')
  db.teams.setTargetHit('Claret', {
    sheet: 'Claret',
    name: 'standardDmgInst',
    dim: 'standardDmg',
  })
  renderRoster(db)
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  expect(db.teams.get('Claret')?.frames[0].ref).toEqual({
    sheet: 'Claret',
    name: 'sharpDmgInst',
    dim: 'sharpDmg',
  })
}, 20000)

it('offers only Add Character on first use and after the last agent is removed', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  renderRoster(db)
  function expectEmptyRoster() {
    expect(
      screen.getByRole('heading', { name: 'Your roster is empty' })
    ).toBeTruthy()
    expect(screen.getAllByRole('button')).toEqual([
      screen.getByRole('button', { name: 'Add Character' }),
    ])
    expect(screen.queryByRole('textbox')).toBeNull()
  }
  expectEmptyRoster()
  act(() => {
    db.chars.getOrCreate('Anby')
  })
  expect(screen.getByRole('button', { name: /Anby/ })).toBeTruthy()
  expect(screen.queryByText('Your roster is empty')).toBeNull()
  act(() => {
    db.chars.remove('Anby')
  })
  expectEmptyRoster()
})

it('announces compact result counts with a subject while focus stays in search', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  db.chars.getOrCreate('Anby')
  db.chars.getOrCreate('Billy')
  renderRoster(db, { width: 320 })
  const count = screen.getByRole('status')
  expect(count.textContent).toBe('2 agents')
  const search = screen.getByRole('textbox', { name: 'Character Name' })
  act(() => search.focus())
  fireEvent.change(search, { target: { value: 'Anby' } })
  expect(count.textContent).toBe('1 of 2 agents')
  expect(document.activeElement).toBe(search)
})

it('clears only the selected criterion and keeps the remaining filters visible', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  // Shipped stats in libs/zzz/stats/Data/Characters/{Anby,Anton,Billy,Qingyi}.json
  for (const key of ['Anby', 'Anton', 'Billy', 'Qingyi'] as const)
    db.chars.getOrCreate(key)
  db.displayCharacter.set({
    specialtyType: ['stun'],
    attribute: ['electric'],
    rarity: ['A'],
  })
  renderRoster(db)
  const search = screen.getByRole<HTMLInputElement>('textbox', {
    name: 'Character Name',
  })
  fireEvent.change(search, { target: { value: 'Anby' } })
  function remove(label: string) {
    fireEvent.click(
      screen.getByRole('button', { name: `Remove filter for ${label}` })
    )
    expect(document.activeElement).toBe(search)
  }
  const count = screen.getByRole('status')
  expect(count.textContent).toBe('1 of 4 agents')
  remove('Stun')
  expect(search.value).toBe('Anby')
  expect(count.textContent).toBe('1 of 4 agents')
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
  expect(document.activeElement).toBe(search)
  expect(search.value).toBe('')
  expect(count.textContent).toBe('2 of 4 agents')
  remove('Electric')
  expect(count.textContent).toBe('3 of 4 agents')
  remove('Rank A')
  expect(count.textContent).toBe('4 agents')
  expect(screen.queryByRole('button', { name: 'Clear all' })).toBeNull()
})

it('explains no matches and resets search and all groups without changing the saved sort', () => {
  const storage = new SandboxStorage()
  const db = new ZzzDatabase(1, storage)
  for (const key of ['Anby', 'Anton', 'Billy', 'Qingyi'] as const)
    db.chars.getOrCreate(key)
  db.displayCharacter.set({
    specialtyType: ['stun'],
    attribute: ['electric'],
    rarity: ['A'],
    sortType: 'name',
    ascending: true,
  })
  const page = renderRoster(db)
  const search = screen.getByRole<HTMLInputElement>('textbox', {
    name: 'Character Name',
  })
  expect(screen.getByRole('button', { name: 'Clear all' })).toBeTruthy()
  fireEvent.change(search, { target: { value: 'Billy' } })
  expect(screen.getByRole('status').textContent).toBe('0 of 4 agents')
  const message = 'No agents match your search or filters'
  expect(screen.getByRole('heading', { name: message })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(search.value).toBe('')
  expect(document.activeElement).toBe(search)
  expect(screen.queryByText(message)).toBeNull()
  function expectReset() {
    expect(screen.getByRole('status').textContent).toBe('4 agents')
    expect(screen.queryByRole('button', { name: /^Remove filter/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Name' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Ascending' })).toBeTruthy()
  }
  expectReset()
  page.unmount()
  renderRoster(new ZzzDatabase(1, storage))
  expectReset()
})

it('counts alternatives in each group using the search and the other two groups', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  // libs/zzz/stats/Data/Characters/*.json. Relative to Anby, Anton changes
  // specialty, Pulchra changes attribute, Qingyi changes rank and Billy changes two.
  for (const key of ['Anby', 'Anton', 'Pulchra', 'Qingyi', 'Billy'] as const)
    db.chars.getOrCreate(key)
  db.displayCharacter.set({
    specialtyType: ['stun'],
    attribute: ['electric'],
    rarity: ['A'],
  })
  renderRoster(db)
  expect(screen.getByRole('status').textContent).toBe('1 of 5 agents')
  for (const [name, selected, alternative] of [
    ['Specialty', 'Stun', 'Attack'],
    ['Attribute', 'Electric', 'Physical'],
    ['Rank', 'Rank A', 'Rank S'],
  ]) {
    const options = within(screen.getByRole('group', { name }))
    expect(
      options.getByRole('button', { name: `${selected}, 1`, pressed: true })
    ).toBeTruthy()
    expect(
      options.getByRole('button', { name: `${alternative}, 1`, pressed: false })
    ).toBeTruthy()
    expect(
      options.getAllByRole('button', { name: /, [1-9]\d*$/ })
    ).toHaveLength(2)
  }
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Anby' } })
  expect(
    screen.getAllByRole('button', { pressed: false, name: /, 0$/ })
  ).toEqual(screen.getAllByRole('button', { pressed: false }))
})
