import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { fireEvent, screen, within } from '@testing-library/react'
import {
  preloadOptimize,
  renderOptimize,
  renderRoster,
  settleSheets,
} from './characterTestUtils'

preloadOptimize()

function filterBy(label: string) {
  fireEvent.click(
    screen.getByRole('button', {
      name: new RegExp(`^${label}, \\d+`),
      pressed: true,
    })
  )
}

function sortAscendingBy(name: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Level' }))
  fireEvent.click(screen.getByRole('menuitem', { name }))
  fireEvent.click(screen.getByRole('button', { name: 'Descending' }))
  expect(screen.getByRole('button', { name })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Ascending' })).toBeTruthy()
}

function filteredRoster() {
  const storage = createTestSandboxStorage()
  const database = new ZzzDatabase(1, storage)
  database.chars.getOrCreate('Anby')
  database.chars.set('Anby', { mindscape: 2 })
  const view = renderRoster(database)
  // Shipped agent data in libs/zzz/stats/Data/Characters/Anby.json.
  filterBy('Electric')
  filterBy('Stun')
  filterBy('Rank A')
  sortAscendingBy('Name')
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Anb' } })
  return { database, storage, view }
}

function openPicker() {
  fireEvent.click(screen.getByRole('button', { name: 'Add Character' }))
  return screen.getByRole('textbox')
}

function expectFreshPicker(ownedCount: number) {
  expect(openPicker()).toHaveProperty('value', '')
  expect(screen.getByRole('button', { name: 'Level' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Descending' })).toBeTruthy()
  const badges = screen.getAllByText('NEW')
  expect(badges).toHaveLength(allCharacterKeys.length - ownedCount)
  const owned = screen.getByRole('heading', { name: 'Anby' })
  expect(
    badges.at(-1)!.compareDocumentPosition(owned) &
      Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy()
}

function narrowPickerTo(agent: 'Nicole' | 'Anby') {
  const search = openPicker()
  fireEvent.change(search, { target: { value: agent } })
  // See libs/zzz/stats/Data/Characters/{Anby,Nicole}.json.
  filterBy(agent === 'Anby' ? 'Stun' : 'Support')
  filterBy(agent === 'Anby' ? 'Electric' : 'Ether')
  sortAscendingBy('Rarity')
  return search
}

function expectRoster(query: string) {
  expect(screen.getByRole('textbox')).toHaveProperty('value', query)
  expect(screen.getByRole('button', { name: 'Name' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Ascending' })).toBeTruthy()
  expect(screen.getByRole('button', { name: /Anby/ })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Nicole/ })).toBeNull()
}

// The file's first test also pays for the first render of the roster and picker.
// That takes 0.6 s on its own, and took 3.6 s next to the other suites.
it('opens the entire catalog with new agents first from a filtered, sorted roster', async () => {
  filteredRoster()
  expectFreshPicker(1)
  expect(document.activeElement).toBe(await screen.findByRole('textbox'))
}, 20000)

it('keeps the active filters and sort local to each database', () => {
  const { storage, view } = filteredRoster()
  view.unmount()
  const other = new ZzzDatabase(2, createTestSandboxStorage())
  other.chars.getOrCreate('Nicole')
  const otherView = renderRoster(other)
  expect(screen.getByRole('button', { name: /Nicole/ })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Level' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Descending' })).toBeTruthy()
  otherView.unmount()
  renderRoster(new ZzzDatabase(1, storage))
  expectRoster('')
})

it.each(['Close', 'Escape', 'backdrop'])(
  'discards the picker on %s and keeps the saved roster across reloads',
  (exit) => {
    const { database, storage, view } = filteredRoster()
    const saved = database.displayCharacter.get()
    const search = narrowPickerTo('Nicole')
    expect(database.displayCharacter.getStorage()).toEqual(saved)
    if (exit === 'Close')
      fireEvent.click(screen.getByRole('button', { name: /^Close/ }))
    else if (exit === 'Escape') fireEvent.keyDown(search, { key: 'Escape' })
    else
      fireEvent.click(
        search
          .closest('[role="presentation"]')!
          .querySelector('[aria-hidden="true"]')!
      )
    expectRoster('Anb')
    expectFreshPicker(1)
    view.unmount()
    const reloaded = new ZzzDatabase(1, storage)
    renderRoster(reloaded)
    expect(reloaded.displayCharacter.get()).toEqual(saved)
    expectRoster('')
  }
)

it.each(['Nicole', 'Anby'] as const)(
  'opens %s once in the editor without relaxing the roster and forgets the picker query',
  async (agent) => {
    const { database, storage, view } = filteredRoster()
    const saved = database.displayCharacter.get()
    const owned = database.chars.get('Anby')
    narrowPickerTo(agent)
    expect(database.displayCharacter.getStorage()).toEqual(saved)
    fireEvent.click(screen.getByRole('button', { name: new RegExp(agent) }))
    const editorAction = await screen.findByText(
      'Delete Character',
      {},
      { timeout: 60000 }
    )
    const editor = within(
      editorAction.closest<HTMLElement>('[role="presentation"]')!
    )
    expect(editor.getAllByText(agent).length).toBeGreaterThan(0)
    const keys = agent === 'Nicole' ? ['Anby', 'Nicole'] : ['Anby']
    expect(database.chars.keys).toEqual(keys)
    expect(database.chars.get('Anby')).toEqual(owned)
    fireEvent.keyDown(editorAction, { key: 'Escape' })
    expectRoster('Anb')
    expectFreshPicker(keys.length)
    view.unmount()
    const reloaded = new ZzzDatabase(1, storage)
    renderRoster(reloaded)
    expect(reloaded.displayCharacter.get()).toEqual(saved)
    expect(reloaded.chars.keys).toEqual(keys)
    expectRoster('')
  },
  70000
)

it('allows changing the Optimize agent and choosing or clearing a teammate other than the main agent', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.chars.getOrCreate('Anby')
  database.dbMeta.set({ optCharKey: 'Anby' })
  database.displayCharacter.set({
    specialtyType: [getCharacterMeta('Anby').specialty],
  })
  await renderOptimize(database)
  fireEvent.click(await screen.findByRole('button', { name: 'Anby' }))
  expect(screen.queryByRole('button', { name: 'None' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /Nicole/ }))
  expect(database.dbMeta.get().optCharKey).toBe('Nicole')
  await settleSheets()
  fireEvent.click(
    await screen.findByRole('button', { name: 'Add First Teammate' })
  )
  expect(screen.queryByRole('button', { name: /Nicole/ })).toBeNull()
  fireEvent.click(screen.getByRole('heading', { name: 'Anby' }))
  expect(database.teams.get('Nicole')?.teammates[1].characterKey).toBe('Anby')
  fireEvent.click(screen.getByRole('button', { name: 'Anby' }))
  fireEvent.click(screen.getByRole('button', { name: 'None' }))
  expect(
    screen.getByRole('button', { name: 'Add First Teammate' })
  ).toBeTruthy()
}, 70000)
