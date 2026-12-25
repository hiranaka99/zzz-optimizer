import {
  createTestSandboxStorage,
  type DBStorage,
} from '@genshin-optimizer/common/database'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderRoster } from './characterTestUtils'

function equip(database: ZzzDatabase, location: 'OrphieMagus' | 'Anby') {
  database.chars.getOrCreate(location)
  const engineId = database.wengines.new({
    ...initialWengine('TheBrimstone'),
    location,
  })
  const discId = database.discs.new({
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
    location,
    lock: true,
    trash: false,
  })
  return { engineId, discId }
}

function expectNoRecords(storage: DBStorage) {
  const saved = new ZzzDatabase(1, storage)
  expect(saved.chars.keys).toEqual([])
  expect(saved.teams.keys).toEqual([])
}

it('returns to the roster without creating records for an unavailable link to Anby', async () => {
  const storage = createTestSandboxStorage()
  const database = new ZzzDatabase(1, storage)
  const { router } = renderRoster(database, { route: '/characters/Anby' })
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/characters')
  )
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Add Character' })
  )
  expectNoRecords(storage)
})

it('says that a link names no agent, without creating records', async () => {
  const storage = createTestSandboxStorage()
  const database = new ZzzDatabase(1, storage)
  const { router } = renderRoster(database, {
    route: '/characters/missing-agent',
  })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeTruthy()
  expect(router.state.location.pathname).toBe('/characters/missing-agent')
  expectNoRecords(storage)
})

async function openDeletion(database: ZzzDatabase) {
  const { router } = renderRoster(database)
  const card = screen.getByRole('button', { name: /Orphie & Magus/ })
  await act(async () => card.focus())
  fireEvent.click(card)
  const trigger = await screen.findByRole(
    'button',
    { name: 'Delete Character' },
    { timeout: 60000 }
  )
  await act(async () => trigger.focus())
  await act(async () => {
    fireEvent.click(trigger)
  })
  const dialog = screen.getByRole('alertdialog', {
    name: 'Delete Orphie & Magus?',
    description:
      /from your roster.*W-Engine and Drive Discs will be unequipped and kept in your inventory/,
  })
  return { trigger, dialog, router }
}

it.each(['Cancel', 'Escape'])(
  'explains deletion and lets %s return to the equipped agent',
  async (action) => {
    const storage = createTestSandboxStorage()
    const database = new ZzzDatabase(1, storage)
    const { engineId, discId } = equip(database, 'OrphieMagus')
    const agent = database.chars.get('OrphieMagus')
    const { trigger, dialog } = await openDeletion(database)
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
    expect(document.activeElement).toBe(cancel)
    await act(async () => {
      if (action === 'Cancel') fireEvent.click(cancel)
      else {
        trigger.focus()
        expect(document.activeElement).not.toBe(trigger)
        const confirm = within(dialog).getByRole('button', { name: 'Delete' })
        confirm.focus()
        fireEvent.keyDown(confirm, { key: 'Escape' })
      }
    })
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(document.activeElement).toBe(trigger)
    const saved = new ZzzDatabase(1, storage)
    expect(saved.chars.get('OrphieMagus')).toEqual(agent)
    expect(saved.wengines.get(engineId)?.location).toBe('OrphieMagus')
    expect(saved.discs.get(discId)?.location).toBe('OrphieMagus')
  },
  70000
)

it('focuses Add Character after deleting the last agent and keeps their gear in inventory', async () => {
  const storage = createTestSandboxStorage()
  const database = new ZzzDatabase(1, storage)
  const { engineId, discId } = equip(database, 'OrphieMagus')
  const engine = database.wengines.get(engineId)
  const equippedDisc = database.discs.get(discId)
  const { dialog, router } = await openDeletion(database)
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
  const add = await screen.findByRole('button', { name: 'Add Character' })
  expect(screen.queryByRole('button', { name: /Orphie & Magus/ })).toBeNull()
  const saved = new ZzzDatabase(1, storage)
  expect(saved.chars.keys).toEqual([])
  expect(saved.wengines.get(engineId)).toEqual({ ...engine, location: '' })
  expect(saved.discs.get(discId)).toEqual({ ...equippedDisc, location: '' })
  expect(document.activeElement).toBe(add)
  await act(async () => router.navigate(-1))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(router.state.location.pathname).toBe('/characters')
  expect(new ZzzDatabase(1, storage).chars.keys).toEqual([])
}, 70000)

it('updates the roster count and leaves another agent and their equipment unchanged', async () => {
  const storage = createTestSandboxStorage()
  const database = new ZzzDatabase(1, storage)
  equip(database, 'OrphieMagus')
  const { engineId, discId } = equip(database, 'Anby')
  const agent = database.chars.get('Anby')
  const engine = database.wengines.get(engineId)
  const equippedDisc = database.discs.get(discId)
  const gear = database.chars.get('Anby')!
  for (const agent of ['OrphieMagus', 'OrphieMagus', 'Anby'] as const)
    database.generatedBuildList.saveBuild({
      agent,
      name: 'Boss build',
      gear: { discIds: gear.equippedDiscs, wengineId: gear.equippedWengine },
    })
  const { dialog } = await openDeletion(database)
  expect(dialog.textContent).toContain('Their 2 saved builds will be deleted.')
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
  const add = await screen.findByRole('button', { name: 'Add Character' })
  expect(document.activeElement).toBe(add)
  expect(screen.getByRole('button', { name: /Anby/ })).toBeTruthy()
  expect(screen.getByText('1', { selector: 'strong' })).toBeTruthy()
  const saved = new ZzzDatabase(1, storage)
  expect(saved.chars.keys).toEqual(['Anby'])
  expect(saved.chars.get('Anby')).toEqual(agent)
  expect(saved.wengines.get(engineId)).toEqual(engine)
  expect(saved.discs.get(discId)).toEqual(equippedDisc)
  expect(saved.generatedBuildList.savedBuilds('OrphieMagus')).toEqual([])
  expect(saved.generatedBuildList.savedBuilds('Anby')).toHaveLength(1)
}, 70000)
