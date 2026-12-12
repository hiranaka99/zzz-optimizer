import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { act, fireEvent, screen, within } from '@testing-library/react'
import { renderRoster } from './characterTestUtils'

function openPicker() {
  fireEvent.click(screen.getByRole('button', { name: 'Add Character' }))
  return screen.getByRole('textbox')
}

function selectAgent(name: string) {
  fireEvent.change(openPicker(), { target: { value: name } })
  fireEvent.click(screen.getByRole('heading', { name }))
  return screen.getByRole('dialog', { name: `Edit ${name}` })
}

it('announces an addition hidden by search and keeps the saved agent when the notice is left alone', async () => {
  const storage = createTestSandboxStorage()
  const db = new ZzzDatabase(1, storage)
  db.chars.getOrCreate('Anby')
  const page = renderRoster(db)
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Anb' } })
  // Shipped display name in dm-localization/assets/locales/en/charNames_gen.json.
  const editor = selectAgent('Orphie & Magus')
  await act(async () => {
    fireEvent.keyDown(editor, { key: 'Escape' })
  })
  expect(screen.getByRole('alert').textContent).toContain(
    'Added Orphie & Magus. Your search or filters hide this agent.'
  )
  expect(screen.getByRole('textbox')).toHaveProperty('value', 'Anb')
  expect(screen.getByRole('status').textContent).toBe('1 of 2 agents')
  expect(
    screen.queryByRole('button', { name: 'Edit Orphie & Magus' })
  ).toBeNull()
  page.unmount()
  renderRoster(new ZzzDatabase(1, storage))
  expect(
    screen.getByRole('button', { name: 'Edit Orphie & Magus' })
  ).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
}, 70000)

it('offers one Clear all for a hidden addition, revealing the saved agent in the original sort order', async () => {
  const storage = createTestSandboxStorage()
  const db = new ZzzDatabase(1, storage)
  db.chars.getOrCreate('Anby')
  // Shipped specialty and attribute in libs/zzz/stats/Data/Characters/{Anby,Nicole}.json.
  db.displayCharacter.set({
    specialtyType: ['stun'],
    attribute: ['electric'],
    sortType: 'name',
    ascending: true,
  })
  renderRoster(db)
  const editor = selectAgent('Nicole')
  const done = await within(editor).findByRole(
    'button',
    { name: 'Done' },
    { timeout: 60000 }
  )
  const saved = new ZzzDatabase(1, storage).chars.get('Nicole')
  expect(saved).toBeDefined()
  await act(async () => {
    fireEvent.click(done)
  })
  const notice = screen.getByRole('alert')
  expect(notice.textContent).toContain('Added Nicole')
  expect(screen.getByRole('status').textContent).toBe('1 of 2 agents')
  const clear = screen.getByRole('button', { name: 'Clear all' })
  expect(within(notice).getByRole('button', { name: 'Clear all' })).toBe(clear)
  await act(async () => {
    fireEvent.click(clear)
  })
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByRole('status').textContent).toBe('2 agents')
  expect(screen.getByRole('button', { name: 'Name' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Ascending' })).toBeTruthy()
  expect(screen.getAllByRole('button', { name: /^Edit / })).toEqual([
    screen.getByRole('button', { name: 'Edit Anby' }),
    screen.getByRole('button', { name: 'Edit Nicole' }),
  ])
  expect(new ZzzDatabase(1, storage).chars.get('Nicole')).toEqual(saved)
}, 70000)

it('does not repeat a previous addition after canceling Add or opening the now owned agent', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  db.chars.getOrCreate('Anby')
  renderRoster(db)
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Anb' } })
  async function closeEditor() {
    const editor = selectAgent('Nicole')
    await act(async () => {
      fireEvent.click(within(editor).getByRole('button', { name: 'Close' }))
    })
  }
  await closeEditor()
  expect(screen.getByRole('alert').textContent).toContain('Added Nicole')
  const picker = openPicker()
  await act(async () => {
    fireEvent.keyDown(picker, { key: 'Escape' })
  })
  expect(screen.queryByRole('alert')).toBeNull()
  await closeEditor()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByRole('status').textContent).toBe('1 of 2 agents')
}, 70000)

it('never announces an already visible addition when the player later changes the search', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  db.chars.getOrCreate('Anby')
  renderRoster(db)
  const search = screen.getByRole('textbox')
  fireEvent.change(search, { target: { value: 'Nic' } })
  const editor = selectAgent('Nicole')
  await act(async () => {
    fireEvent.keyDown(editor, { key: 'Escape' })
  })
  expect(screen.getByRole('button', { name: 'Edit Nicole' })).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
  fireEvent.change(search, { target: { value: 'Anb' } })
  expect(screen.queryByRole('alert')).toBeNull()
}, 70000)

it('dismisses the notice without clearing a no-match query or removing its recovery action', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  db.chars.getOrCreate('Anby')
  renderRoster(db)
  const search = screen.getByRole('textbox')
  fireEvent.change(search, { target: { value: 'no matches' } })
  const editor = selectAgent('Nicole')
  await act(async () => {
    fireEvent.keyDown(editor, { key: 'Escape' })
  })
  const notice = within(screen.getByRole('alert'))
  expect(screen.getByRole('button', { name: 'Clear all' })).toBeTruthy()
  fireEvent.click(notice.getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(search).toHaveProperty('value', 'no matches')
  expect(screen.getByRole('status').textContent).toBe('0 of 2 agents')
  expect(screen.getByRole('button', { name: 'Clear all' })).toBeTruthy()
}, 70000)

it('clears the notice when a filter changes even if search still hides the agent', async () => {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  db.chars.getOrCreate('Anby')
  // Shipped specialty in libs/zzz/stats/Data/Characters/Anby.json.
  db.displayCharacter.set({ specialtyType: ['stun'] })
  renderRoster(db)
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Anb' } })
  const editor = selectAgent('Nicole')
  await act(async () => {
    fireEvent.keyDown(editor, { key: 'Escape' })
  })
  expect(screen.getByRole('alert').textContent).toContain('Added Nicole')
  await act(async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove filter for Stun' })
    )
  })
  expect(screen.getByRole('status').textContent).toBe('1 of 2 agents')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByRole('button', { name: 'Clear all' })).toBeTruthy()
}, 70000)

it('does not announce an addition deleted before leaving the editor', async () => {
  const storage = createTestSandboxStorage()
  const db = new ZzzDatabase(1, storage)
  db.chars.getOrCreate('Anby')
  renderRoster(db)
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Anb' } })
  const editor = selectAgent('Nicole')
  const remove = await within(editor).findByRole(
    'button',
    { name: 'Delete Character' },
    { timeout: 60000 }
  )
  await act(async () => {
    fireEvent.click(remove)
  })
  const confirmation = within(screen.getByRole('alertdialog'))
  await act(async () => {
    fireEvent.click(confirmation.getByRole('button', { name: 'Delete' }))
  })
  expect(screen.getByRole('status').textContent).toBe('1 agent')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(new ZzzDatabase(1, storage).chars.keys).toEqual(['Anby'])
}, 70000)
