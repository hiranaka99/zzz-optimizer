import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import { renderOptimize, setupAnby, targetTurboVolt } from './optimizeTestUtils'

afterEach(() => vi.unstubAllGlobals())

async function openBuild(transfer = false) {
  vi.stubGlobal('Worker', SolverWorker)
  const { database } = setupAnby({
    optWengine: true,
    useEquipped: true,
    useEquippedWengine: true,
  })
  targetTurboVolt(database)
  const discIds = objKeyMap(allDiscSlotKeys, (slotKey) =>
    database.discs.new({
      slotKey,
      setKey: Number(slotKey) <= 4 ? 'AstralVoice' : 'BloodwingNocturne',
      rarity: 'S',
      level: 15,
      mainStatKey: discSlotToMainStatKeys[slotKey][0],
      substats: [
        { key: 'atk_', upgrades: 2 },
        { key: 'def_', upgrades: 2 },
        { key: 'crit_', upgrades: 2 },
        { key: 'crit_dmg_', upgrades: 2 },
      ],
      location: transfer && (slotKey === '1' || slotKey === '6') ? 'Billy' : '',
      lock: false,
      trash: false,
    })
  )
  const wengineId = database.wengines.new({
    ...initialWengine('DemaraBatteryMarkII'),
    location: transfer ? 'Jane' : '',
  })
  const oldEngine = transfer
    ? database.wengines.new({
        ...initialWengine('SteamOven'),
        location: 'Anby',
        level: 1,
        modification: 0,
      })
    : ''
  const oldDisc = transfer
    ? database.discs.new({
        ...database.discs.getStorage(discIds[1]),
        setKey: 'SwingJazz',
        location: 'Anby',
        level: 0,
        substats: [],
      })
    : ''
  const view = await renderOptimize(database)
  fireEvent.click(screen.getByRole('button', { name: /^optimize$/i }))
  await screen.findByText(/Build 1:/, {}, { timeout: 10000 })
  return { database, discIds, wengineId, oldEngine, oldDisc, view }
}

function equip() {
  fireEvent.click(screen.getByRole('button', { name: 'Equip build 1' }))
}

it('reviews a previous inventory build after a disc ID change and reload before equipping it', async () => {
  const { database, discIds, wengineId, view } = await openBuild()
  view.unmount()
  const [original] = database.generatedBuildList.values
  const remapped = 'zzz_disc_99'
  const { format, version, dbVersion, source } = database.exportZOOD()
  database.importZOOD(
    {
      format,
      version,
      dbVersion,
      source,
      discs: database.discs.values.map((disc) =>
        disc.id === discIds[1] ? { ...disc, id: remapped } : disc
      ),
    },
    false,
    false
  )
  const reopened = new ZzzDatabase(1, database.storage)
  await renderOptimize(reopened)
  expect(reopened.generatedBuildList.values[0]).toMatchObject({
    target: original.target,
    targetLabel: original.targetLabel,
    buildDate: original.buildDate,
    builds: [{ discIds: { 1: remapped } }],
  })
  expect(screen.getByRole('group', { name: 'Build 1' }).textContent).toMatch(
    /Previous.*DMG.*Turbo Volt.*1st-Hit/
  )
  const before = reopened.exportZOOD()
  const review = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Review build 1' }))
  review()
  const dialog = screen.getByRole('dialog')
  expect(dialog.textContent).toMatch(/previous result/i)
  expect(dialog.textContent).toMatch(/Slot 1.*Astral Voice/)
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(reopened.exportZOOD()).toEqual(before)
  review()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm equip' }))
  expect(await screen.findByText(/Equipped build 1 on Anby/)).toBeTruthy()
  expect(screen.getByText('Equipped')).toBeTruthy()
  expect(screen.getByText('Previous result')).toBeTruthy()
  expect(reopened.chars.get('Anby')).toMatchObject({
    equippedDiscs: { ...discIds, 1: remapped },
    equippedWengine: wengineId,
  })
}, 30000)

it('does not attach a newer search target to an imported legacy list with the same ID', async () => {
  const { database, view } = await openBuild()
  const [[id, { builds }]] = database.generatedBuildList.entries
  const { format, version, dbVersion, source } = database.exportZOOD()
  act(() => {
    database.importZOOD(
      {
        format,
        version,
        dbVersion,
        source,
        generatedBuildList: [
          { id, buildDate: 1, builds: [{ ...builds[0], value: 42 }] },
        ],
      },
      false,
      false
    )
  })
  expect(screen.getByRole('group', { name: 'Build 1' }).textContent).toMatch(
    /Previous.*Unknown metric 42/
  )
  expect(screen.getByRole('button', { name: 'Review build 1' })).toBeTruthy()
  view.unmount()
  const reopened = new ZzzDatabase(1, database.storage)
  await renderOptimize(reopened)
  const row = screen.getByRole('group', { name: 'Build 1' })
  expect(row.textContent).toMatch(/Unknown metric 42.*Unknown target/)
  expect(row.textContent).not.toMatch(/Turbo Volt|DMG|vs equipped/)
  expect(reopened.generatedBuildList.get(id)?.target).toBeUndefined()
}, 30000)

it('shows previous transfers, blocks a missing piece on confirm and returns to search controls', async () => {
  const { database, discIds, oldEngine } = await openBuild(true)
  act(() => {
    database.teams.setFrame0('Anby', {
      ref: { sheet: 'stat', name: 'pen', dim: 'final' },
    })
  })
  fireEvent.click(screen.getByRole('button', { name: 'Review build 1' }))
  const dialog = screen.getByRole('dialog')
  expect(dialog.textContent).toMatch(/Previous result.*Turbo Volt.*DMG/)
  expect(dialog.textContent).toMatch(/Billy.*Slot 1.*Astral Voice.*Swing Jazz/)
  expect(dialog.textContent).toMatch(/Jane.*Demara Battery Mark II.*Steam Oven/)
  act(() => {
    database.discs.remove(discIds[6])
  })
  const before = database.exportZOOD()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm equip' }))
  expect((await screen.findByRole('alert')).textContent).toMatch(/missing/i)
  expect(database.exportZOOD()).toEqual(before)
  expect(database.wengines.getStorage(oldEngine).location).toBe('Anby')
  expect(database.discs.getStorage(discIds[1]).location).toBe('Billy')
  fireEvent.click(screen.getByRole('button', { name: 'Back to search' }))
  expect(document.activeElement).toBe(
    screen.getByRole('region', { name: 'Search controls' })
  )
}, 30000)

it('equips inventory gear directly and tracks the equipped build when the baseline changes', async () => {
  const { database, discIds, wengineId } = await openBuild()
  equip()
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() =>
    expect(
      screen.getAllByRole('status').map((status) => status.textContent)
    ).toContainEqual(
      expect.stringMatching(/Equipped build 1 on Anby.*baseline/i)
    )
  )
  expect(screen.getByText('Equipped')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Equip build 1' })).toBeNull()
  expect(database.chars.get('Anby')).toMatchObject({
    equippedDiscs: discIds,
    equippedWengine: wengineId,
  })
  for (const id of Object.values(discIds))
    expect(database.discs.getStorage(id).location).toBe('Anby')
  expect(database.wengines.getStorage(wengineId).location).toBe('Anby')
  fireEvent.click(screen.getByRole('button', { name: /^optimize$/i }))
  await screen.findByText(/vs equipped/i, {}, { timeout: 10000 })
  expect(screen.queryByText(/Equipped build 1 on Anby/)).toBeNull()
  expect(screen.getByText('Equipped')).toBeTruthy()
  act(() => {
    database.discs.set(discIds[1], { location: '' })
  })
  expect(screen.queryByText('Equipped')).toBeNull()
  expect(screen.getByRole('button', { name: 'Review build 1' })).toBeTruthy()
}, 30000)

it('previews transfers and empty slots, cancels without changes and confirms every swap together', async () => {
  const { database, discIds, wengineId, oldEngine, oldDisc } =
    await openBuild(true)
  const before = database.exportZOOD()
  equip()
  const dialog = screen.getByRole('dialog', { name: /equip build 1 on Anby/i })
  expect(dialog.textContent).toMatch(/Anby.*Steam Oven.*Demara Battery Mark II/)
  expect(dialog.textContent).toMatch(
    /Billy.*Slot 1.*Astral Voice.*Swing Jazz.*Slot 6.*Bloodwing Nocturne.*Empty/
  )
  expect(dialog.textContent).toMatch(
    /Jane.*W-Engine.*Demara Battery Mark II.*Steam Oven/
  )
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(database.exportZOOD()).toEqual(before)
  equip()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm equip' }))
  expect(await screen.findByText(/Equipped build 1 on Anby/)).toBeTruthy()
  expect(database.chars.get('Anby')).toMatchObject({
    equippedDiscs: discIds,
    equippedWengine: wengineId,
  })
  expect(database.chars.get('Billy')?.equippedDiscs).toMatchObject({
    1: oldDisc,
    6: '',
  })
  expect(database.chars.get('Jane')?.equippedWengine).toBe(oldEngine)
  expect(database.discs.getStorage(oldDisc).location).toBe('Billy')
  expect(database.wengines.getStorage(oldEngine).location).toBe('Jane')
  expect(database.wengines.getStorage(wengineId).location).toBe('Anby')
  for (const id of Object.values(discIds))
    expect(database.discs.getStorage(id).location).toBe('Anby')
}, 30000)

it.each(['owner', 'empty slot', 'displaced item', 'missing item'] as const)(
  'stops the entire equip if a previously reviewed %s changes',
  async (change) => {
    const { database, discIds, oldEngine, wengineId } = await openBuild(true)
    equip()
    act(() => {
      if (change === 'owner')
        database.discs.set(discIds[1], { location: 'Jane' })
      if (change === 'empty slot')
        database.discs.set(discIds[2], { location: 'Anby' })
      if (change === 'displaced item')
        database.wengines.set(oldEngine, { phase: 2 })
      if (change === 'missing item') database.wengines.remove(wengineId)
    })
    const before = database.exportZOOD()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm equip' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /equipment.*changed|missing/i
    )
    expect(database.exportZOOD()).toEqual(before)
    expect(database.discs.getStorage(discIds[6]).location).toBe('Billy')
    expect(database.wengines.getStorage(oldEngine).location).toBe('Anby')
  },
  30000
)

it('preserves every saved assignment when storage rejects the W-Engine transfer', async () => {
  const { database, discIds, wengineId, oldDisc, oldEngine } =
    await openBuild(true)
  equip()
  const before = database.exportZOOD()
  const { storage } = database
  const save = storage.set.bind(storage)
  const reject = vi.spyOn(storage, 'set').mockImplementation((id, value) => {
    if (id === wengineId)
      throw new DOMException('Storage full', 'QuotaExceededError')
    save(id, value)
  })
  try {
    fireEvent.click(screen.getByRole('button', { name: 'Confirm equip' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /could not save/i
    )
    expect(database.exportZOOD()).toEqual(before)
    expect(database.chars.get('Anby')).toMatchObject({
      equippedDiscs: { 1: oldDisc, 6: '' },
      equippedWengine: oldEngine,
    })
    expect(database.chars.get('Billy')?.equippedDiscs).toMatchObject({
      1: discIds[1],
      6: discIds[6],
    })
    expect(database.chars.get('Jane')?.equippedWengine).toBe(wengineId)
    for (const id of [...Object.values(discIds), oldDisc])
      expect(database.discs.getStorage(id).location).toBe(
        database.discs.get(id)?.location
      )
    expect(database.wengines.getStorage(wengineId).location).toBe('Jane')
    expect(database.wengines.getStorage(oldEngine).location).toBe('Anby')
  } finally {
    reject.mockRestore()
  }
}, 30000)

it('preserves a newer saved assignment even if the open page has not seen it yet', async () => {
  const { database, discIds, wengineId, oldEngine } = await openBuild(true)
  equip()
  const { storage } = database
  storage.set(wengineId, {
    ...database.wengines.getStorage(wengineId),
    location: '',
  })
  fireEvent.click(screen.getByRole('button', { name: 'Confirm equip' }))
  expect((await screen.findByRole('alert')).textContent).toMatch(
    /equipment.*changed/i
  )
  expect(database.wengines.getStorage(wengineId).location).toBe('')
  expect(database.wengines.getStorage(oldEngine).location).toBe('Anby')
  expect(database.discs.getStorage(discIds[1]).location).toBe('Billy')
}, 30000)
