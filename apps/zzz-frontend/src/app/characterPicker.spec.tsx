import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { fireEvent, screen } from '@testing-library/react'
import {
  preloadOptimize,
  renderOptimize,
  renderRoster,
} from './characterTestUtils'

preloadOptimize()

const total = allCharacterKeys.length

function openPicker(
  database = new ZzzDatabase(1, createTestSandboxStorage()),
  width = 1440
) {
  renderRoster(database, { width })
  fireEvent.click(screen.getByRole('button', { name: 'Add Character' }))
  return screen.getByRole<HTMLInputElement>('textbox', {
    name: 'Character Name',
  })
}

it('counts available agents even on an empty roster', () => {
  const search = openPicker()
  expect(screen.getAllByText('NEW')).toHaveLength(total)
  const status = screen.getByRole('status')
  expect(status.textContent).toBe(`${total} catalog agents`)
  // Shipped English labels and libs/zzz/stats/Data/Characters/Soldier{0Anby,11}.json
  fireEvent.change(search, { target: { value: 'Soldier' } })
  expect(status.textContent).toBe(`2 of ${total} catalog agents`)
  expect(screen.getByRole('button', { name: 'Attack, 2' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Fire, 1' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Electric, 1' })).toBeTruthy()
})

it('tallies alternatives against the other filters and removes only the chosen criterion', () => {
  const search = openPicker()
  fireEvent.change(search, { target: { value: 'Soldier' } })
  fireEvent.click(screen.getByRole('button', { name: 'Attack, 2' }))
  fireEvent.click(screen.getByRole('button', { name: 'Electric, 1' }))
  const status = screen.getByRole('status')
  expect(status.textContent).toBe(`1 of ${total} catalog agents`)
  expect(
    screen.getByRole('button', { name: 'Fire, 1', pressed: false })
  ).toBeTruthy()
  expect(
    screen.getByRole('button', { name: 'Attack, 1', pressed: true })
  ).toBeTruthy()
  // libs/zzz/stats/Data/Characters/{Anby,Soldier0Anby}.json
  fireEvent.change(search, { target: { value: 'Anby' } })
  expect(
    screen.getByRole('button', { name: 'Stun, 1', pressed: false })
  ).toBeTruthy()
  expect(
    screen.getByRole('button', { name: 'Electric, 1', pressed: true })
  ).toBeTruthy()
  fireEvent.click(
    screen.getByRole('button', { name: 'Remove filter for Attack' })
  )
  expect(document.activeElement).toBe(search)
  expect(search.value).toBe('Anby')
  expect(status.textContent).toBe(`2 of ${total} catalog agents`)
  fireEvent.click(
    screen.getByRole('button', { name: 'Remove filter for Electric' })
  )
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
  expect(search.value).toBe('')
  expect(status.textContent).toBe(`${total} catalog agents`)
})

it('explains no matches and resets only picker criteria, preserving sort and the roster', () => {
  const storage = createTestSandboxStorage()
  const database = new ZzzDatabase(1, storage)
  database.chars.getOrCreate('Anby')
  database.displayCharacter.set({ specialtyType: ['stun'], sortType: 'rarity' })
  const saved = database.displayCharacter.get()
  const search = openPicker(database)
  fireEvent.change(search, { target: { value: 'Soldier' } })
  fireEvent.click(screen.getByRole('button', { name: 'Attack, 2' }))
  fireEvent.click(screen.getByRole('button', { name: 'Fire, 1' }))
  fireEvent.click(screen.getByRole('button', { name: 'Level' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Name' }))
  fireEvent.click(screen.getByRole('button', { name: 'Descending' }))
  expect(screen.getByRole('button', { name: 'Clear all' })).toBeTruthy()
  fireEvent.change(search, { target: { value: 'Anby' } })
  const status = screen.getByRole('status')
  expect(status.textContent).toBe(`0 of ${total} catalog agents`)
  const message = 'No agents match your search or filters'
  expect(screen.getByRole('heading', { name: message })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(search.value).toBe('')
  expect(document.activeElement).toBe(search)
  expect(screen.queryByText(message)).toBeNull()
  expect(screen.queryByRole('button', { name: /^Remove filter/ })).toBeNull()
  expect(status.textContent).toBe(`${total} catalog agents`)
  expect(screen.getByRole('button', { name: 'Name' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Ascending' })).toBeTruthy()
  fireEvent.keyDown(search, { key: 'Escape' })
  expect(screen.getByRole('button', { name: 'Rarity' })).toBeTruthy()
  const reloaded = new ZzzDatabase(1, storage)
  expect(reloaded.chars.keys).toEqual(['Anby'])
  expect(reloaded.displayCharacter.get()).toEqual(saved)
})

it('distinguishes new and owned agents at 320px and opens the existing record', async () => {
  const storage = createTestSandboxStorage()
  const database = new ZzzDatabase(1, storage)
  database.chars.getOrCreate('Soldier0Anby')
  database.chars.set('Soldier0Anby', { mindscape: 2 })
  const saved = database.chars.get('Soldier0Anby')
  const search = openPicker(database, 320)
  fireEvent.change(search, { target: { value: 'Anby' } })
  expect(screen.getByRole('status').textContent).toBe(
    `2 of ${total} catalog agents`
  )
  expect(screen.getByRole('button', { name: /^Anby.*NEW/i })).toBeTruthy()
  const owned = screen.getByRole('button', { name: /Soldier 0 - Anby.*Owned/i })
  expect(owned.textContent).toContain('Owned')
  expect(owned.textContent).toContain('M2')
  fireEvent.click(owned)
  expect(
    screen.getByRole('dialog', { name: 'Edit Soldier 0 - Anby' })
  ).toBeTruthy()
  await screen.findByRole('button', { name: 'Done' }, { timeout: 60000 })
  const reloaded = new ZzzDatabase(1, storage)
  expect(reloaded.chars.keys).toEqual(['Soldier0Anby'])
  expect(reloaded.chars.get('Soldier0Anby')).toEqual(saved)
}, 70000)

it('asks which agent to optimize without adding a catalog entry to an imported roster', async () => {
  const storage = createTestSandboxStorage()
  const database = new ZzzDatabase(1, storage)
  const owned = allCharacterKeys[1]
  database.chars.getOrCreate(owned)
  await renderOptimize(database)
  await screen.findByRole(
    'dialog',
    { name: 'Select Character' },
    { timeout: 60000 }
  )
  expect(database.chars.keys).toEqual([owned])
  expect(new ZzzDatabase(1, storage).chars.keys).toEqual([owned])
}, 70000)

it('excludes the main agent and None from teammate results and tallies even after reset', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.chars.getOrCreate('Anby')
  database.dbMeta.set({ optCharKey: 'Anby' })
  await renderOptimize(database)
  fireEvent.click(
    await screen.findByRole('button', { name: 'Add First Teammate' })
  )
  const status = screen.getByRole('status')
  expect(status.textContent).toBe(`${total - 1} catalog agents`)
  const search = screen.getByRole('textbox', { name: 'Character Name' })
  fireEvent.change(search, { target: { value: 'Anby' } })
  expect(status.textContent).toBe(`1 of ${total - 1} catalog agents`)
  expect(screen.getByRole('heading', { name: 'Soldier 0 - Anby' })).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Anby' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Stun, 0' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Electric, 1' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Stun, 0' }))
  expect(status.textContent).toBe(`0 of ${total - 1} catalog agents`)
  expect(screen.getByRole('button', { name: 'None' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(status.textContent).toBe(`${total - 1} catalog agents`)
  expect(screen.queryByRole('heading', { name: 'Anby' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'None' }))
  expect(
    screen.getByRole('button', { name: 'Add First Teammate' })
  ).toBeTruthy()
}, 70000)
