import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  initialWengine,
  loadLiveImport,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import initial from '@genshin-optimizer/zzz/db/liveImport/examples/01-initial-connection.json'
import { theme } from '@genshin-optimizer/zzz/theme'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'

import { rejectStorageWrite } from '../../../../tools/testing/rejectStorageWrite'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import * as testUtils from './optimizeTestUtils'

const { renderOptimize, setupAnby } = testUtils

beforeAll(loadLiveImport)

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

function setupBuild(
  transfer = false,
  { setupAnby, targetTurboVolt } = testUtils
) {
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
  return { database, discIds, wengineId, oldEngine, oldDisc }
}

async function openBuild(transfer = false, utils = testUtils) {
  const setup = setupBuild(transfer, utils)
  const view = await utils.renderOptimize(setup.database)
  fireEvent.click(screen.getByRole('button', { name: /^optimize$/i }))
  await screen.findByText(/Build 1:/, {}, { timeout: 10000 })
  return { ...setup, view }
}

function equip() {
  fireEvent.click(screen.getByRole('button', { name: 'Equip build 1' }))
}

/** The texts of the changed slots in the open review, in order */
const reviewRows = () =>
  within(screen.getByRole('dialog'))
    .getAllByRole('listitem')
    .map((row) => row.textContent)

it('keeps saved build buttons idle during filter edits and reviews the current owner', async () => {
  const { database, discIds, wengineId } = setupBuild()
  const config = database.optConfigs.keys[0]
  database.optConfigs.newOrSetGeneratedBuildList(config, {
    buildDate: 1,
    builds: [{ discIds, wengineId, value: 42 }],
  })
  const rendered = vi.fn()
  await renderOptimize(database, true, {
    ...theme,
    components: {
      ...theme.components,
      MuiButton: {
        styleOverrides: {
          root: ({ ownerState }) => {
            if (ownerState.children === 'Review') rendered()
            return {}
          },
        },
      },
    },
  })
  expect(rendered).toHaveBeenCalled()
  rendered.mockClear()
  act(() => {
    database.optConfigs.set(config, { optWengine: false })
  })
  expect(rendered).not.toHaveBeenCalled()
  act(() => {
    database.discs.set(discIds[1], { location: 'Billy' })
  })
  fireEvent.click(screen.getByRole('button', { name: /Review build 1/ }))
  expect(
    within(await screen.findByRole('dialog')).getByText('Worn by Billy')
  ).toBeTruthy()
}, 20000)

it('blocks a pending transfer when another tab enables Live Import but keeps search and saved results available', async () => {
  vi.stubGlobal('origin', 'http://localhost:4200')
  vi.stubGlobal(
    'WebSocket',
    class {
      close() {}
    }
  )
  const { database, oldEngine } = setupBuild(true)
  const empty = {
    ...initial.steps.at(-1)!.message,
    agents: [],
    discs: [],
    wengines: [],
  }
  const review = database.liveImport.preview(empty)
  if (typeof review === 'string') throw Error(review)
  expect(database.liveImport.apply(empty, review)).toBe('applied')
  const view = await renderOptimize(database)
  const optimize = () =>
    fireEvent.click(screen.getByRole('button', { name: /^optimize$/i }))
  optimize()
  await screen.findByText(/Build 1:/, {}, { timeout: 10000 })
  equip()
  const confirm = screen.getByRole('button', { name: 'Confirm equip' })
  try {
    localStorage.setItem('zzzLiveImportEnabled', 'true')
    fireEvent.click(confirm)
    expect(database.chars.get('Anby')?.equippedWengine).toBe(oldEngine)
    act(() =>
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'zzzLiveImportEnabled' })
      )
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    const action = () =>
      screen.getByRole<HTMLButtonElement>('button', { name: 'Equip build 1' })
    expect(action().disabled).toBe(true)
    const saved = database.generatedBuildList.values[0]
    optimize()
    await waitFor(() =>
      expect(database.generatedBuildList.values[0]).not.toBe(saved)
    )
    expect(database.generatedBuildList.values[0].builds.length).toBeGreaterThan(
      0
    )
    expect(action().disabled).toBe(true)
    localStorage.removeItem('zzzLiveImportEnabled')
    act(() =>
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'zzzLiveImportEnabled' })
      )
    )
    expect(action().disabled).toBe(false)
  } finally {
    localStorage.removeItem('zzzLiveImportEnabled')
    view.unmount()
  }
}, 30000)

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
  expect(screen.getByText(/previous search/i).textContent).toMatch(
    /Turbo Volt.*1st-Hit.*DMG/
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
  expect(reopened.chars.get('Anby')).toMatchObject({
    equippedDiscs: { ...discIds, 1: remapped },
    equippedWengine: wengineId,
  })
  // The swap is synchronous. The newly equipped W-Engine can suspend the
  // confirmation while its team sheet loads for the first time.
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  expect(await screen.findByText(/Equipped build 1 on Anby/)).toBeTruthy()
  expect(screen.getByText('Equipped')).toBeTruthy()
  expect(screen.getByText(/previous search/i)).toBeTruthy()
}, 30000)

it('does not attach a newer search target to an imported legacy list with the same ID', async () => {
  const { database, view } = await openBuild()
  const [[id, { builds }]] = database.generatedBuildList.entries
  // The list belongs to a squad, so the file has that squad as well.
  const file = database.exportZOOD()
  act(() => {
    database.importZOOD(
      {
        ...file,
        generatedBuildList: [
          { id, buildDate: 1, builds: [{ ...builds[0], value: 42 }] },
        ],
      },
      false,
      false
    )
  })
  expect(screen.getByText(/previous search: Unknown target/)).toBeTruthy()
  expect(screen.getByRole('group', { name: 'Build 1' }).textContent).toContain(
    'Unknown metric 42'
  )
  expect(screen.getByRole('button', { name: 'Review build 1' })).toBeTruthy()
  view.unmount()
  const reopened = new ZzzDatabase(1, database.storage)
  await renderOptimize(reopened)
  const row = screen.getByRole('group', { name: 'Build 1' })
  expect(row.textContent).toContain('Unknown metric 42')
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
  const rows = reviewRows()
  expect(rows[0]).toMatch(
    /Slot 1.*Astral Voice.*Worn by Billy.*Swing Jazz.*Goes to Billy/
  )
  expect(rows[6]).toMatch(
    /Demara Battery Mark II.*Worn by Jane.*Steam Oven.*Goes to Jane/
  )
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

it('confirms equip even when swapping out the W-Engine supplying the current hit', async () => {
  const { database, discIds, wengineId } = setupBuild()
  // Same live hit as CharCalcProvider.test.tsx, from the 3.4 Cannon Rotor sheet.
  const key = 'Billy'
  database.dbMeta.set({ optCharKey: key })
  database.chars.getOrCreate(key)
  database.teams.getOrCreate(key)
  database.wengines.new({ ...initialWengine('CannonRotor'), location: key })
  const configId = database.optConfigs.new()
  database.teams.setTeammateOptConfigId(key, key, configId)
  database.teams.setFrame0(key, {
    ref: { sheet: 'CannonRotor', name: 'damage', dim: 'standardDmg' },
  })
  database.optConfigs.newOrSetGeneratedBuildList(configId, {
    buildDate: 1,
    builds: [{ discIds, wengineId, value: 42 }],
  })
  await renderOptimize(database)
  fireEvent.click(await screen.findByRole('button', { name: 'Review build 1' }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm equip' }))
  expect(await screen.findByText(/target is unavailable/i)).toBeTruthy()
  expect(screen.queryByRole('group', { name: 'Build 1' })).toBeNull()
  expect(
    screen.getByText(/Equipped build 1 on Billy/).closest('[role="status"]')
  ).toBeTruthy()
}, 30000)

it('equips inventory gear directly and tracks the equipped build when the baseline changes', async () => {
  const { database, discIds, wengineId } = await openBuild()
  equip()
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() =>
    expect(
      screen.getAllByRole('status').map((status) => status.textContent)
    ).toContainEqual(
      expect.stringMatching(/Equipped build 1 on Anby.*over the old build/)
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
  // Every build replaces the agent's own gear, so the result still holds.
  expect(screen.queryByText('Equipped')).toBeNull()
  expect(screen.getByRole('button', { name: 'Equip build 1' })).toBeTruthy()
}, 30000)

it('previews transfers and empty slots, cancels without changes and confirms every swap together', async () => {
  const { database, discIds, wengineId, oldEngine, oldDisc } =
    await openBuild(true)
  const before = database.exportZOOD()
  equip()
  const dialog = screen.getByRole('dialog', { name: /equip build 1 on Anby/i })
  const rows = reviewRows()
  expect(rows).toHaveLength(7)
  expect(rows[0]).toMatch(
    /Slot 1.*Astral Voice · Lv\. 15.*Worn by Billy.*Replaces Swing Jazz · Lv\. 0.*Goes to Billy/
  )
  expect(rows[1]).toMatch(
    /Slot 2.*Astral Voice · Lv\. 15.*In the inventory.*Fills an empty slot/
  )
  expect(rows[5]).toMatch(
    /Slot 6.*Bloodwing Nocturne · Lv\. 15.*Worn by Billy.*Fills an empty slot/
  )
  expect(rows[6]).toMatch(
    /W-Engine.*Demara Battery Mark II · Lv\. 60 · Phase 1.*Worn by Jane.*Replaces Steam Oven · Lv\. 1 · Phase 1.*Goes to Jane/
  )
  expect(within(dialog).getAllByText(/will have an empty slot/)).toHaveLength(1)
  expect(
    within(dialog).getByText('Billy will have an empty slot: Disc 6')
  ).toBeTruthy()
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

it('shows the stats of both discs, and only the slots that change', async () => {
  const { database, discIds, wengineId, oldDisc } = setupBuild(true)
  for (const slot of ['2', '3', '4', '5', '6'] as const)
    database.discs.set(discIds[slot], { location: 'Anby' })
  database.wengines.set(wengineId, { location: 'Anby' })
  database.discs.set(discIds[1], { location: '' })
  database.discs.set(oldDisc, {
    level: 3,
    substats: [
      { key: 'pen', upgrades: 1 },
      { key: 'anomProf', upgrades: 1 },
      { key: 'crit_dmg_', upgrades: 2 },
    ],
  })
  database.optConfigs.newOrSetGeneratedBuildList(database.optConfigs.keys[0], {
    buildDate: 1,
    builds: [{ discIds, wengineId, value: 42 }],
  })
  await renderOptimize(database)
  fireEvent.click(screen.getByRole('button', { name: 'Review build 1' }))
  const [row, ...others] = within(screen.getByRole('dialog')).getAllByRole(
    'listitem'
  )
  expect(others).toHaveLength(0)
  expect(row.textContent).toMatch(
    /Slot 1.*In the inventory.*2200.*6\.0% \+1.*9\.6% \+1.*Swing Jazz.*Goes to the inventory/
  )
  const stats = within(row)
    .getAllByRole('img')
    .map((image) => image.getAttribute('aria-label'))
    .filter(Boolean)
  expect(stats).toEqual([
    ...['HP', 'ATK', 'DEF', 'CRIT Rate', 'CRIT DMG'],
    ...['HP', 'PEN', 'Anomaly Proficiency', 'CRIT DMG'],
  ])
  expect(screen.queryByText(/will have an empty slot/)).toBeNull()
}, 30000)

it('undoes all swaps once from Setup and refreshes the build comparison', async () => {
  const { database, discIds, wengineId, oldEngine, oldDisc } =
    await openBuild(true)
  equip()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm equip' }))
  const undo = { name: /undo.*build 1.*Anby/i }
  expect(await screen.findByRole('button', undo)).toBeTruthy()
  fireEvent.click(screen.getByRole('tab', { name: 'Setup' }))
  fireEvent.click(await screen.findByRole('button', undo))
  expect(
    (await screen.findByText(/restored.*Anby/i)).closest('[role="status"]')
  ).toBeTruthy()
  expect(screen.queryByRole('button', undo)).toBeNull()
  expect(database.chars.get('Anby')).toMatchObject({
    equippedDiscs: { 1: oldDisc, 2: '', 3: '', 4: '', 5: '', 6: '' },
    equippedWengine: oldEngine,
  })
  expect(database.chars.get('Billy')?.equippedDiscs).toMatchObject({
    1: discIds[1],
    6: discIds[6],
  })
  expect(database.chars.get('Jane')?.equippedWengine).toBe(wengineId)
  expect(database.discs.getStorage(oldDisc).location).toBe('Anby')
  expect(database.wengines.getStorage(oldEngine).location).toBe('Anby')
  expect(database.wengines.getStorage(wengineId).location).toBe('Jane')
  for (const [slot, id] of Object.entries(discIds))
    expect(database.discs.getStorage(id).location).toBe(
      slot === '1' || slot === '6' ? 'Billy' : ''
    )
  fireEvent.click(screen.getByRole('tab', { name: 'Optimize & Builds' }))
  expect(
    await screen.findByRole('button', { name: 'Equip build 1' })
  ).toBeTruthy()
  expect(screen.queryByRole('button', undo)).toBeNull()
  expect(screen.queryByText(/Equipped build 1 on Anby/)).toBeNull()
  const row = within(screen.getByRole('group', { name: 'Build 1' }))
  expect(row.getByText(/vs equipped/i)).toBeTruthy()
}, 30000)

it('preserves later locks and unrelated assignments when undoing a transfer', async () => {
  const { database, discIds, oldEngine } = await openBuild(true)
  equip()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm equip' }))
  const undo = await screen.findByRole('button', { name: /undo.*build 1/i })
  let extra = ''
  act(() => {
    database.wengines.set(oldEngine, { lock: true })
    database.discs.set(discIds[1], { lock: true })
    extra = database.discs.new({
      ...database.discs.getStorage(discIds[2]),
      location: 'Billy',
    })
  })
  fireEvent.click(undo)
  expect(database.discs.getStorage(discIds[1])).toMatchObject({
    location: 'Billy',
    lock: true,
  })
  expect(database.wengines.getStorage(oldEngine)).toMatchObject({
    location: 'Anby',
    lock: true,
  })
  expect(database.chars.get('Billy')?.equippedDiscs[2]).toBe(extra)
  expect(database.discs.getStorage(extra).location).toBe('Billy')
}, 30000)

it('keeps Undo through a new search, cancellation and failure, then replaces it on success', async () => {
  const { database, discIds, wengineId } = await openBuild()
  equip()
  let alternate = ''
  act(() => {
    alternate = database.discs.new({
      ...database.discs.getStorage(discIds[1]),
      substats: [
        { key: 'atk_', upgrades: 1 },
        { key: 'def_', upgrades: 3 },
        { key: 'crit_', upgrades: 2 },
        { key: 'crit_dmg_', upgrades: 2 },
      ],
      location: 'Billy',
    })
  })
  await waitFor(() =>
    expect(screen.getByText('Disc 1').textContent).toMatch(/Disc 1 2/)
  )
  fireEvent.click(screen.getByRole('button', { name: /^optimize$/i }))
  await screen.findByText(/Build 2:/, {}, { timeout: 10000 })
  const chooseAlternative = () =>
    fireEvent.click(screen.getByRole('button', { name: /^equip build /i }))
  const originalUndo = { name: /undo.*build 1.*Anby/i }
  chooseAlternative()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(await screen.findByRole('button', originalUndo)).toBeTruthy()
  chooseAlternative()
  const reject = vi
    .spyOn(database.storage, 'set')
    .mockImplementationOnce(() => {
      throw new DOMException('Storage full', 'QuotaExceededError')
    })
  try {
    fireEvent.click(screen.getByRole('button', { name: 'Confirm equip' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /could not save/i
    )
  } finally {
    reject.mockRestore()
  }
  expect(screen.getByRole('button', originalUndo)).toBeTruthy()
  chooseAlternative()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm equip' }))
  const undo = await screen.findByRole('button', {
    name: /undo.*build 2.*Anby/i,
  })
  expect(database.discs.getStorage(alternate).location).toBe('Anby')
  expect(database.discs.getStorage(discIds[1]).location).toBe('Billy')
  fireEvent.click(undo)
  expect(database.discs.getStorage(alternate).location).toBe('Billy')
  expect(database.chars.get('Anby')).toMatchObject({
    equippedDiscs: discIds,
    equippedWengine: wengineId,
  })
  expect(screen.queryByRole('button', { name: /undo/i })).toBeNull()
  expect(screen.queryByText(/Equipped build .* on Anby/)).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
}, 30000)

it.each(['switch', 'reload'])(
  'clears Undo on database %s',
  async (action) => {
    const { database, view, wengineId } = await openBuild()
    equip()
    const undo = { name: /undo.*build 1/i }
    expect(await screen.findByRole('button', undo)).toBeTruthy()
    if (action === 'switch') {
      view.switchDatabase(setupAnby({}).database)
      expect(screen.queryByRole('button', undo)).toBeNull()
      view.switchDatabase(database)
    } else {
      view.unmount()
      await renderOptimize(new ZzzDatabase(1, database.storage))
    }
    expect(await screen.findByText('Equipped')).toBeTruthy()
    expect(screen.queryByRole('button', undo)).toBeNull()
    expect(database.wengines.getStorage(wengineId).location).toBe('Anby')
  },
  30000
)

it('rolls back a rejected Undo and lets the player retry', async () => {
  const { database, discIds, oldDisc, oldEngine } = await openBuild(true)
  equip()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm equip' }))
  const undo = await screen.findByRole('button', { name: /undo.*build 1/i })
  const reject = rejectStorageWrite(database, oldEngine)
  try {
    fireEvent.click(undo)
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /could not save/i
    )
    expect(database.discs.getStorage(oldDisc).location).toBe('Billy')
    expect(database.discs.getStorage(discIds[6]).location).toBe('Anby')
    expect(database.wengines.getStorage(oldEngine).location).toBe('Jane')
    expect(database.chars.get('Anby')?.equippedDiscs).toEqual(discIds)
  } finally {
    reject.mockRestore()
  }
  fireEvent.click(screen.getByRole('button', { name: /undo.*build 1/i }))
  expect(database.discs.getStorage(oldDisc).location).toBe('Anby')
  expect(database.wengines.getStorage(oldEngine).location).toBe('Anby')
  expect(screen.queryByRole('alert')).toBeNull()
}, 30000)

it.each([
  'filled slot',
  'moved disc',
  'deleted engine',
  'replaced engine',
  'replaced disc',
] as const)(
  'blocks the entire Undo after a later edit (%s)',
  async (change) => {
    const { database, discIds, oldDisc, oldEngine, wengineId } =
      await openBuild(true)
    equip()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm equip' }))
    const undo = await screen.findByRole('button', { name: /undo.*build 1/i })
    act(() => {
      if (change === 'filled slot')
        database.discs.new({
          ...database.discs.getStorage(discIds[6]),
          location: 'Billy',
        })
      if (change === 'moved disc') database.discs.set(oldDisc, { location: '' })
      if (change === 'deleted engine') database.wengines.remove(oldEngine)
      if (change === 'replaced engine') {
        const engine = database.wengines.remove(oldEngine)!
        expect(database.wengines.new(engine)).toBe(oldEngine)
      }
      if (change === 'replaced disc') {
        const disc = database.discs.remove(oldDisc)!
        expect(database.discs.new(disc)).toBe(oldDisc)
      }
    })
    const edited = database.exportZOOD()
    fireEvent.click(undo)
    expect(database.exportZOOD()).toEqual(edited)
    expect(database.discs.getStorage(discIds[6]).location).toBe('Anby')
    expect(database.wengines.getStorage(wengineId).location).toBe('Anby')
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /undo.*changed.*missing/i
    )
  },
  30000
)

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
  const reject = rejectStorageWrite(database, wengineId)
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

it.each<[string, () => unknown, () => unknown]>([
  ['equipping a build', () => {}, equip],
  [
    'undoing it',
    equip,
    () =>
      fireEvent.click(screen.getByRole('button', { name: /undo.*build 1/i })),
  ],
  [
    'saving search results',
    () => {},
    async () => {
      fireEvent.click(screen.getByRole('button', { name: /^optimize$/i }))
      await screen.findByRole('button', { name: 'Retry' }, { timeout: 10000 })
    },
  ],
])(
  'leaves it to the app to explain why an outdated tab refuses %s',
  async (_, prepare, use) => {
    // A tab stays outdated until a reload, so give this one its own modules.
    vi.resetModules()
    const { database } = await openBuild(
      false,
      await import('./optimizeTestUtils.js')
    )
    prepare()
    const before = database.storage.entries
    localStorage.setItem('zzz_db_ver', '10')
    await act(async () => {
      await use()
    })
    expect(database.isCurrent()).toBe(false)
    expect(database.storage.entries).toEqual(before)
    expect(screen.queryByRole('alert')).toBeNull()
  },
  30000
)
