import {
  DBLocalStorage,
  loadJsonOrB64GzipFromStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import {
  compressToB64Gzip,
  objKeyMap,
  unzipFromB64Gzip,
} from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  allWengineKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  getSlotSummary,
  ZzzDatabase,
  deleteData,
  importZOOD,
  previewZOOD,
  replaceWith,
} from '@genshin-optimizer/zzz/db'
import { maxedDevWengine } from '@genshin-optimizer/zzz/db/devData'
import {
  DatabaseProvider,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'

const slots = [1, 2, 3, 4] as const
type Slot = (typeof slots)[number]

async function populate(active: Slot) {
  for (const slot of slots) {
    const storage =
      slot === active ? new DBLocalStorage(localStorage) : new SandboxStorage()
    const db = new ZzzDatabase(slot, storage)
    db.dbMeta.set({ name: `Inventory ${slot}` })
    db.wengines.new({ ...maxedDevWengine(allWengineKeys[0]), location: 'Anby' })
    for (let i = 0; i < slot; i++)
      db.discs.set(`zzz_disc_${i}`, {
        setKey: 'FangedMetal',
        rarity: 'S',
        level: 0,
        slotKey: '1',
        mainStatKey: 'hp',
        substats: [],
        location: i === 0 ? 'Anby' : '',
        lock: false,
        trash: false,
        // The slots share their discs.
        addedDate: 1766620800000 + i,
      })
    await db.toExtraLocalDB()
  }
}

function summary(db: ZzzDatabase) {
  return [
    db.dbMeta.get().name,
    db.chars.keys.length,
    db.discs.keys.length,
    db.wengines.keys.length,
  ]
}

function openApp() {
  return renderHook(useDatabaseContext, { wrapper: DatabaseProvider })
}

function recover(slot: Slot) {
  const saved = loadJsonOrB64GzipFromStorage(`zzz_extraDatabase_${slot}`)
  return new ZzzDatabase(slot, new SandboxStorage(saved))
}

function saveBuild(db: ZzzDatabase) {
  const generatedBuildListId = db.generatedBuildList.new({
    buildDate: 12345,
    builds: [
      {
        value: 58,
        wengineId: 'zzz_wengine_0',
        discIds: {
          '1': 'zzz_disc_0',
          '2': undefined,
          '3': undefined,
          '4': undefined,
          '5': undefined,
          '6': undefined,
        },
      },
    ],
  })
  const optConfigId = db.optConfigs.new({ generatedBuildListId })
  db.teams.getOrCreate('Anby')
  db.teams.set('Anby', { teammates: [{ characterKey: 'Anby', optConfigId }] })
  db.teams.setTargetHit('Anby', { sheet: 'stat', name: 'atk', dim: 'final' })
}

function expectSavedBuild(db: ZzzDatabase) {
  const team = db.teams.get('Anby')
  expect(team?.frames[0].ref).toEqual({
    sheet: 'stat',
    name: 'atk',
    dim: 'final',
  })
  const config = db.optConfigs.get(team?.teammates[0].optConfigId)
  expect(
    db.generatedBuildList.get(config?.generatedBuildListId)?.builds[0]
  ).toMatchObject({
    value: 58,
    wengineId: 'zzz_wengine_0',
    discIds: { '1': 'zzz_disc_0' },
  })
  expect(db.chars.get('Anby')).toMatchObject({
    equippedWengine: 'zzz_wengine_0',
    equippedDiscs: { '1': 'zzz_disc_0' },
  })
}

function normalizedExport(db: ZzzDatabase) {
  return JSON.parse(
    JSON.stringify(db.exportZOOD(), (key, value) =>
      key === 'lastEdit' || key === 'buildDate' ? undefined : value
    )
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
})

it('can immediately recover a first edit on pagehide before any async backup', () => {
  const app = openApp()
  const { database } = app.result.current
  database.dbMeta.set({ name: 'Cold edit' })
  window.dispatchEvent(new Event('pagehide'))
  expect(recover(1).dbMeta.get().name).toBe('Cold edit')
  app.unmount()
})

it('opens and closes a backed-up slot without running the backup codec or writing a tab marker', async () => {
  await populate(2)
  vi.useFakeTimers()
  const decode = vi.spyOn(window, 'atob')
  const encode = vi.spyOn(window, 'btoa')
  const writes = vi.spyOn(Storage.prototype, 'setItem')
  const removals = vi.spyOn(Storage.prototype, 'removeItem')
  const app = openApp()
  vi.runAllTimers()
  window.dispatchEvent(new Event('pagehide'))
  app.unmount()
  expect(decode).not.toHaveBeenCalled()
  expect(encode).not.toHaveBeenCalled()
  expect(writes).not.toHaveBeenCalledWith(
    'zzz_newTabDetection',
    expect.anything()
  )
  expect(removals).not.toHaveBeenCalledWith('zzz_newTabDetection')
})

it('keeps edits durable across reload without compressing on short pauses or unmount', async () => {
  await populate(1)
  vi.useFakeTimers()
  const app = openApp()
  const { database } = app.result.current
  const encode = vi.spyOn(window, 'btoa')
  database.dbMeta.set({ name: 'First' })
  vi.advanceTimersByTime(2000)
  database.dbMeta.set({ name: 'Second' })
  saveBuild(database)
  vi.advanceTimersByTime(5000)
  app.unmount()
  expect(encode).not.toHaveBeenCalled()
  const reload = openApp()
  expect(reload.result.current.database.dbMeta.get().name).toBe('Second')
  expectSavedBuild(reload.result.current.database)
  window.dispatchEvent(new Event('pagehide'))
  expectSavedBuild(recover(1))
  reload.unmount()
})

function hideTab() {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  document.dispatchEvent(new Event('visibilitychange'))
}

it('defers background revisions and loads the latest inventory once on return', async () => {
  await populate(1)
  const app = openApp()
  const before = app.result.current.database
  const visibility = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('hidden')
  const other = new ZzzDatabase(1, new DBLocalStorage(localStorage))
  const key = 'zzz_databaseRevision'
  for (const name of ['First', 'Latest']) {
    other.dbMeta.set({ name })
    localStorage.setItem(key, name)
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key }))
    })
    expect(app.result.current.database === before).toBe(true)
    expect(before.isCurrent()).toBe(false)
  }
  visibility.mockReturnValue('visible')
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
  const current = app.result.current.database
  expect(current.dbMeta.get().name).toBe('Latest')
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key }))
  })
  expect(app.result.current.database).toBe(current)
  app.unmount()
})

it('backs up asynchronously when hidden and flushes later edits on pagehide', async () => {
  await populate(2)
  const reads = vi.spyOn(Storage.prototype, 'getItem')
  const app = openApp()
  expect(reads).not.toHaveBeenCalledWith('zzz_extraDatabase_2')
  const { database } = app.result.current
  database.dbMeta.set({ name: 'Hidden' })
  const encode = vi.spyOn(window, 'btoa')
  hideTab()
  expect(encode).not.toHaveBeenCalled()
  await vi.waitFor(() =>
    expect(localStorage.getItem('zzz_backupPending_2')).toBeNull()
  )
  expect(recover(2).dbMeta.get().name).toBe('Hidden')
  saveBuild(database)
  window.dispatchEvent(new Event('pagehide'))
  expectSavedBuild(recover(2))
  app.unmount()
})

it('can save an inactive slot without native compression streams', async () => {
  vi.stubGlobal('CompressionStream', undefined)
  const db = new ZzzDatabase(2, new SandboxStorage())
  db.dbMeta.set({ name: 'Portable' })
  await db.toExtraLocalDB()
  expect(recover(2).dbMeta.get().name).toBe('Portable')
})

it('discards a background backup that finishes after a newer edit and pagehide', async () => {
  await populate(1)
  const app = openApp()
  const { database } = app.result.current
  database.dbMeta.set({ name: 'Before' })
  const pending = database.toExtraLocalDB()
  saveBuild(database)
  window.dispatchEvent(new Event('pagehide'))
  await pending
  expectSavedBuild(recover(1))
  app.unmount()
})

it('keeps new edits pending if another tab switches slots during an explicit backup', async () => {
  await populate(1)
  const owner = openApp()
  const db = owner.result.current.database
  const pending = db.toExtraLocalDB()
  saveBuild(db)
  const other = openApp()
  const { database, databases, setDatabase } = other.result.current
  act(() => {
    databases[1].swapStorage(database)
    setDatabase(1, databases[1])
  })
  await pending
  expectSavedBuild(recover(1))
  owner.unmount()
  other.unmount()
})

it('reuses unchanged gear JSON while backing up new edits to the same slot', async () => {
  await populate(2)
  const app = openApp()
  const { database } = app.result.current
  const [first, second] = database.discs.keys
  database.discs.set(first, { lock: true })
  database.flushBackup()
  const stringify = vi.spyOn(JSON, 'stringify')
  database.discs.set(second, { trash: true })
  database.flushBackup()
  const serialized = stringify.mock.calls.map(([value]) => value)
  stringify.mockRestore()
  expect(serialized).not.toContainEqual(
    expect.objectContaining({ slotKey: '1', lock: true })
  )
  const restored = recover(2)
  expect(restored.discs.get(first)?.lock).toBe(true)
  expect(restored.discs.get(second)?.trash).toBe(true)
  app.unmount()
})

it('preserves pending edits when another tab opens and switches slots before the next backup', async () => {
  await populate(1)
  const first = openApp()
  saveBuild(first.result.current.database)
  const second = openApp()
  const { database, databases, setDatabase } = second.result.current
  act(() => {
    databases[1].swapStorage(database)
    setDatabase(1, databases[1])
  })
  first.unmount()
  second.unmount()
  expectSavedBuild(recover(1))
})

it('keeps a clean slot clean when an equipment patch is rejected', async () => {
  await populate(1)
  const app = openApp()
  const { database } = app.result.current
  const before = database.dbMeta.get()
  const encode = vi.spyOn(window, 'btoa')
  expect(database.wengines.set('missing', () => ({ lock: true }))).toBe(false)
  app.unmount()
  expect(database.dbMeta.get()).toBe(before)
  expect(encode).not.toHaveBeenCalled()
})

it('persists display preferences without editing the inventory or scheduling a backup', async () => {
  await populate(1)
  vi.useFakeTimers()
  const app = openApp()
  const { database } = app.result.current
  const meta = database.dbMeta.get()
  const encode = vi.spyOn(window, 'btoa')
  database.displayDisc.set((state) => {
    state.filterOption.showEquipped = false
  })
  database.displayWengine.set({ showInventory: false })
  database.displayCharacter.set({ ascending: true })
  vi.runAllTimers()
  app.unmount()
  expect(database.dbMeta.get()).toBe(meta)
  expect(encode).not.toHaveBeenCalled()
  const reload = openApp()
  const saved = reload.result.current.database
  expect(saved.displayDisc.get().filterOption.showEquipped).toBe(false)
  expect(saved.displayWengine.get().showInventory).toBe(false)
  expect(saved.displayCharacter.get().ascending).toBe(true)
  reload.unmount()
})

it('retains per-slot filters through a swap and reload without recompressing inventory', async () => {
  await populate(1)
  const app = openApp()
  const { database, databases, setDatabase } = app.result.current
  const encode = vi.spyOn(window, 'btoa')
  database.displayWengine.set({ showInventory: false })
  database.dbMeta.set({ optCharKey: 'Billy' })
  act(() => {
    databases[1].swapStorage(database)
    setDatabase(1, databases[1])
  })
  app.unmount()
  const reload = openApp()
  const { databases: saved } = reload.result.current
  expect(saved[1].displayWengine.get().showInventory).toBe(true)
  expect(saved[0].displayWengine.get().showInventory).toBe(false)
  expect(saved[0].dbMeta.get().optCharKey).toBe('Billy')
  reload.unmount()
  expect(encode).not.toHaveBeenCalled()
})

it('syncs the last-used Agent across tabs without bumping the revision or reloading the database', async () => {
  await populate(1)
  const first = openApp()
  const before = first.result.current.database
  const revisionBefore = localStorage.getItem('zzz_databaseRevision')
  const encode = vi.spyOn(window, 'btoa')

  const second = openApp()
  second.result.current.database.dbMeta.set({ optCharKey: 'Billy' })
  expect(localStorage.getItem('zzz_databaseRevision')).toBe(revisionBefore)
  expect(localStorage.getItem('zzz_backupPending_1')).toBeNull()
  expect(before.isCurrent()).toBe(true)

  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: 'zzz_dbMeta' }))
    document.dispatchEvent(new Event('visibilitychange'))
  })
  expect(first.result.current.database).toBe(before)
  expect(first.result.current.database.dbMeta.get().optCharKey).toBe('Billy')
  expect(before.isCurrent()).toBe(true)

  // Real metadata edits still bump the revision and reload the other tab.
  second.result.current.database.dbMeta.set({ name: 'Renamed' })
  expect(localStorage.getItem('zzz_databaseRevision')).not.toBe(revisionBefore)
  expect(before.isCurrent()).toBe(false)
  act(() => {
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'zzz_databaseRevision' })
    )
  })
  expect(first.result.current.database).not.toBe(before)
  expect(first.result.current.database.dbMeta.get().name).toBe('Renamed')

  first.unmount()
  second.unmount()
  expect(encode).not.toHaveBeenCalled()
})

it('does not overwrite a newer slot name with a cached metadata patch from a stale tab', async () => {
  await populate(1)
  const first = openApp()
  const second = openApp()
  second.result.current.database.dbMeta.set({ name: 'Renamed' })
  first.result.current.database.dbMeta.set({ optCharKey: 'Anby' })
  first.unmount()
  second.unmount()
  const reload = openApp()
  expect(reload.result.current.database.dbMeta.get().name).toBe('Renamed')
  reload.unmount()
})

it('keeps new work in a slot when an older tab closes before the storage notification', async () => {
  await populate(1)
  const standby = openApp()
  const owner = openApp()
  saveBuild(owner.result.current.database)
  window.dispatchEvent(new Event('pagehide'))
  owner.unmount()
  standby.unmount()
  expectSavedBuild(recover(1))
})

it.each(['hidden', 'pagehide'])(
  'does not back up a previous tab’s stale inventory on %s after a slot switch',
  async (event) => {
    await populate(1)
    const standby = openApp()
    const owner = openApp()
    const { database, databases, setDatabase } = owner.result.current
    saveBuild(database)
    act(() => {
      databases[1].swapStorage(database)
      setDatabase(1, databases[1])
    })
    owner.unmount()
    if (event === 'hidden') hideTab()
    else window.dispatchEvent(new Event('pagehide'))
    expectSavedBuild(recover(1))
    expect(summary(recover(2))).toEqual(['Inventory 2', 1, 2, 1])
    standby.unmount()
  }
)

it('rejects late solver results before and after a tab refresh or slot swap', async () => {
  await populate(1)
  const owner = openApp()
  const { database, databases, setDatabase } = owner.result.current
  const config = database.optConfigs.new({})
  await Promise.resolve()
  const standby = openApp()
  const old = standby.result.current.database
  const save = (db: ZzzDatabase) =>
    db.optConfigs.newOrSetGeneratedBuildList(config, {
      buildDate: 12345,
      builds: [],
    })
  expect(save(database)).toBe(true)
  expect(save(old)).toBe(false)
  act(() => window.dispatchEvent(new Event('pageshow')))
  expect(save(old)).toBe(false)
  const refreshed = standby.result.current.database
  act(() => {
    databases[1].swapStorage(database)
    setDatabase(1, databases[1])
  })
  expect(save(refreshed)).toBe(false)
  expect(save(database)).toBe(false)
  expect(
    new ZzzDatabase(2, new DBLocalStorage(localStorage)).generatedBuildList.size
  ).toBe(0)
  standby.unmount()
  owner.unmount()
})

it('does not treat a missing active slot during a storage reset as slot one for solver saves', () => {
  const app = openApp()
  const { database } = app.result.current
  const config = database.optConfigs.new({})
  localStorage.removeItem('zzz_dbIndex')
  const before = { ...localStorage }
  expect(
    database.optConfigs.newOrSetGeneratedBuildList(config, {
      buildDate: 12345,
      builds: [],
    })
  ).toBe(false)
  expect({ ...localStorage }).toEqual(before)
  app.unmount()
})

it('retries a failed backup before releasing live storage to another slot', async () => {
  await populate(1)
  const app = openApp()
  const { database, databases } = app.result.current
  const target = databases[2]
  database.dbMeta.set({ name: 'Pending' })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new DOMException('Storage full', 'QuotaExceededError')
  })
  expect(() => target.swapStorage(database)).toThrow('Storage full')
  expect(localStorage.getItem('zzz_dbIndex')).toBe('1')
  target.swapStorage(database)
  expect(recover(1).dbMeta.get().name).toBe('Pending')
  app.unmount()
})

it('keeps backing up metadata edits after a delete', async () => {
  await populate(1)
  const app = openApp()
  await act(async () => {
    const { database, setDatabase } = app.result.current
    setDatabase(0, (await deleteData(database)) as ZzzDatabase)
  })
  const { database } = app.result.current
  expect(summary(recover(1))).toEqual(['Database 1', 0, 0, 0])
  database.dbMeta.set({ name: 'New inventory' })
  window.dispatchEvent(new Event('pagehide'))
  expect(recover(1).dbMeta.get().name).toBe('New inventory')
  app.unmount()
})

it('refreshes the backup for team and build edits that leave the inventory counts unchanged', async () => {
  await populate(2)
  const app = openApp()
  saveBuild(app.result.current.database)
  const expected = normalizedExport(app.result.current.database)
  window.dispatchEvent(new Event('pagehide'))
  app.unmount()

  const reload = openApp()
  expect(normalizedExport(reload.result.current.database)).toEqual(expected)
  expectSavedBuild(reload.result.current.database)
  reload.unmount()
  const recovered = recover(2)
  expectSavedBuild(recovered)
  expect(normalizedExport(recovered)).toEqual(expected)
})

it('restores legacy gzip alongside single-encoded pagehide backups', async () => {
  await populate(1)
  const legacy = ZzzDatabase.loadBackup(2)
  localStorage.setItem('zzz_extraDatabase_2', compressToB64Gzip(legacy))
  const app = openApp()
  const { database, databases } = app.result.current
  expect(summary(databases[1])).toEqual(['Inventory 2', 1, 2, 1])
  database.dbMeta.set({ name: 'Line\n"🎵"' })
  saveBuild(database)
  window.dispatchEvent(new Event('pagehide'))
  const raw = unzipFromB64Gzip(localStorage.getItem('zzz_extraDatabase_1')!)
  expect(raw).toContain(localStorage.getItem('zzz_disc_0')!)
  expect(recover(1).dbMeta.get().name).toBe('Line\n"🎵"')
  expectSavedBuild(recover(1))
  app.unmount()
})

it('decodes compressed backups without first parsing base64 as JSON', async () => {
  await populate(1)
  const key = 'zzz_extraDatabase_1'
  const raw = localStorage.getItem(key)
  const parse = vi.spyOn(JSON, 'parse')
  const snapshot = loadJsonOrB64GzipFromStorage(key)
  expect(parse.mock.calls.some(([input]) => input === raw)).toBe(false)
  localStorage.setItem(key, `  ${JSON.stringify(snapshot)}`)
  expect(loadJsonOrB64GzipFromStorage(key)).toEqual(snapshot)
})

it('rebuilds an unreadable active backup from its live inventory', async () => {
  await populate(2)
  localStorage.setItem('zzz_extraDatabase_2', 'damaged backup')
  const app = openApp()
  expect(summary(app.result.current.database)).toEqual(['Inventory 2', 1, 2, 1])
  window.dispatchEvent(new Event('pagehide'))
  app.unmount()
  expect(summary(recover(2))).toEqual(['Inventory 2', 1, 2, 1])
})

it.each([1, 2] as const)(
  'imports into slot %i, resets only that inventory and restores its exported backup',
  async (slot) => {
    await populate(1)
    const index = slot - 1
    const app = openApp()
    const { databases, setDatabase } = app.result.current
    const source = databases[3]
    saveBuild(source)
    await source.toExtraLocalDB()
    const expected = normalizedExport(source)
    const target = databases[index]
    const storage = new SandboxStorage()
    storage.copyFrom(target.storage)
    const preview = new ZzzDatabase(slot, storage)
    importZOOD(
      preview,
      JSON.parse(JSON.stringify(source.exportZOOD())),
      false,
      false
    )
    expect(summary(target)).toEqual([`Inventory ${slot}`, 1, slot, 1])
    await act(async () => {
      expect(
        await replaceWith(target, preview, app.result.current.database)
      ).toBe(true)
      setDatabase(index, preview)
    })
    expect(summary(app.result.current.databases[index])).toEqual([
      'Inventory 4',
      1,
      4,
      1,
    ])
    app.unmount()

    const reload = openApp()
    const imported = reload.result.current.databases[index]
    expect(normalizedExport(imported)).toEqual(expected)
    expectSavedBuild(imported)
    const backup = JSON.stringify(imported.exportZOOD())
    expect(
      await deleteData(imported, reload.result.current.database)
    ).toBeTruthy()
    reload.unmount()

    const afterReset = openApp()
    const empty = afterReset.result.current.databases[index]
    expect(summary(empty)).toEqual([`Database ${slot}`, 0, 0, 0])
    expect(normalizedExport(afterReset.result.current.databases[3])).toEqual(
      expected
    )
    importZOOD(empty, JSON.parse(backup), false, false)
    await empty.toExtraLocalDB()
    afterReset.unmount()

    const restored = openApp()
    const recovered = restored.result.current.databases[index]
    expect(normalizedExport(recovered)).toEqual(expected)
    expectSavedBuild(recovered)
    restored.unmount()
  }
)

it('rejects a replaced slot if the active generation changes during compression', async () => {
  await populate(1)
  const app = openApp()
  const { database } = app.result.current
  const { importedDatabase } = previewZOOD(
    database,
    database.exportZOOD(),
    false,
    false
  )
  importedDatabase.dbMeta.set({ name: 'Stale' })
  const before = localStorage.getItem('zzz_extraDatabase_1')
  const replacement = replaceWith(database, importedDatabase)
  localStorage.setItem('zzz_databaseRevision', 'other-tab')
  expect(await replacement).toBe(false)
  app.unmount()
  expect(localStorage.getItem('zzz_extraDatabase_1')).toBe(before)
  expect(
    new ZzzDatabase(1, new DBLocalStorage(localStorage)).dbMeta.get().name
  ).toBe('Inventory 1')
})

it('restores the original slot after a replacement backup fails', async () => {
  await populate(3)
  const app = openApp()
  const { database } = app.result.current
  const before = database.exportZOOD()
  const { importedDatabase } = previewZOOD(
    database,
    database.exportZOOD(),
    false,
    false
  )
  importedDatabase.dbMeta.set({ name: 'Not saved' })
  importedDatabase.discs.clear()
  const write = Storage.prototype.setItem
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
    this: Storage,
    key,
    value
  ) {
    if (key === 'zzz_extraDatabase_3') throw Error('Storage full')
    write.call(this, key, value)
  })
  await expect(replaceWith(database, importedDatabase)).rejects.toThrow(
    'Storage full'
  )
  expect(database.isActive()).toBe(true)
  expect(
    new ZzzDatabase(3, new DBLocalStorage(localStorage)).exportZOOD()
  ).toEqual(before)
  app.unmount()
})

it('swaps slots without rewriting shared equipment and retains both exports', async () => {
  await populate(1)
  const app = openApp()
  const { database, databases, setDatabase } = app.result.current
  const next = databases[2]
  const before = database.exportZOOD()
  const after = next.exportZOOD()
  const writes = vi.spyOn(Storage.prototype, 'setItem')
  const removals = vi.spyOn(Storage.prototype, 'removeItem')
  act(() => {
    next.swapStorage(database)
    setDatabase(2, next)
  })
  app.unmount()
  for (const key of ['zzz_disc_0', 'zzz_wengine_0', 'zzz_character_Anby']) {
    expect(removals).not.toHaveBeenCalledWith(key)
    expect(writes).not.toHaveBeenCalledWith(key, expect.anything())
  }
  expect(
    new ZzzDatabase(3, new DBLocalStorage(localStorage)).exportZOOD()
  ).toEqual(after)
  expect(recover(1).exportZOOD()).toEqual(before)
})

it('switches inventories without opening unrelated slots and retains edits on both sides', async () => {
  await populate(1)
  const reads = vi.spyOn(Storage.prototype, 'getItem')
  const app = openApp()
  const { database, databases, setDatabase } = app.result.current
  const target = databases[3]
  saveBuild(database)
  const expected = normalizedExport(database)
  target.dbMeta.set({ name: 'Fourth' })
  await target.toExtraLocalDB()
  act(() => {
    target.swapStorage(database)
    expectSavedBuild(recover(1))
    setDatabase(3, target)
  })
  expect(summary(app.result.current.database)).toEqual(['Fourth', 1, 4, 1])
  app.unmount()
  const next = openApp()
  expect(summary(next.result.current.database)).toEqual(['Fourth', 1, 4, 1])
  const original = next.result.current.databases[0]
  expectSavedBuild(original)
  expect(normalizedExport(original)).toEqual(expected)
  next.unmount()
  expect(reads).not.toHaveBeenCalledWith('zzz_extraDatabase_2')
  expect(reads).not.toHaveBeenCalledWith('zzz_extraDatabase_3')
})

it('reads inactive names, edit times and counts without accessing their backups', async () => {
  await populate(1)
  const lastEdit = recover(3).dbMeta.get().lastEdit
  const app = openApp()
  const reads = vi.spyOn(Storage.prototype, 'getItem')
  expect(getSlotSummary(app.result.current.databases, 2)).toEqual({
    name: 'Inventory 3',
    lastEdit,
    numChar: 1,
    numDiscs: 3,
    numWengines: 1,
  })
  expect(reads).not.toHaveBeenCalledWith('zzz_extraDatabase_3')
  app.unmount()
})

it('backfills missing or malformed summaries once, preserving legacy backups', async () => {
  await populate(1)
  localStorage.removeItem('zzz_extraDatabaseSummary_2')
  localStorage.setItem('zzz_extraDatabaseSummary_3', '{')
  localStorage.setItem('zzz_extraDatabaseSummary_4', '{"name":false}')
  const writes = vi.spyOn(Storage.prototype, 'setItem')
  for (let visit = 0; visit < 2; visit++) {
    const app = openApp()
    const reads = vi.spyOn(Storage.prototype, 'getItem')
    for (const slot of [2, 3, 4]) {
      expect(
        getSlotSummary(app.result.current.databases, slot - 1)
      ).toMatchObject({
        name: `Inventory ${slot}`,
        numDiscs: slot,
      })
      if (visit)
        expect(reads).not.toHaveBeenCalledWith(`zzz_extraDatabase_${slot}`)
      expect(writes).not.toHaveBeenCalledWith(
        `zzz_extraDatabase_${slot}`,
        expect.anything()
      )
    }
    reads.mockRestore()
    app.unmount()
  }
})

it('preserves all four saved snapshots on an unchanged visit, including Settings', async () => {
  await populate(3)
  const writes = vi.spyOn(Storage.prototype, 'setItem')
  const app = openApp()
  expect(app.result.current.databases.map(summary)).toHaveLength(4)
  app.unmount()
  expect(
    writes.mock.calls
      .map(([key]) => key)
      .filter((key) => key.startsWith('zzz_extraDatabase_'))
  ).toEqual([])
})

it('migrates a legacy inactive snapshot once, when Settings first reads it', async () => {
  await populate(1)
  const key = 'zzz_extraDatabase_4'
  const original = loadJsonOrB64GzipFromStorage(key)
  const legacy = JSON.stringify({
    ...original,
    zzz_db_ver: '3',
    zzz_team_Anby: JSON.stringify({
      teammates: [{ characterKey: 'Anby' }],
      frames: [{ tag: { q: 'atk', qt: 'final' } }],
    }),
  })
  localStorage.setItem(key, legacy)
  const app = openApp()
  expect(localStorage.getItem(key)).toBe(legacy)
  const ref = { sheet: 'stat', name: 'atk', dim: 'final' }
  expect(
    app.result.current.databases[3].teams.get('Anby')?.frames[0].ref
  ).toEqual(ref)
  app.unmount()
  await vi.waitFor(() => expect(localStorage.getItem(key)).not.toBe(legacy))
  const migrated = loadJsonOrB64GzipFromStorage(key)
  expect(migrated.zzz_db_ver).toBe(original.zzz_db_ver)
  expect(JSON.parse(migrated.zzz_team_Anby).frames[0].ref).toEqual(ref)

  const writes = vi.spyOn(Storage.prototype, 'setItem')
  const reads = vi.spyOn(Storage.prototype, 'getItem')
  const next = openApp()
  expect(
    next.result.current.databases[3].teams.get('Anby')?.frames[0].ref
  ).toEqual(ref)
  expect(summary(next.result.current.databases[3])).toEqual([
    'Inventory 4',
    1,
    4,
    1,
  ])
  next.unmount()
  expect(writes).not.toHaveBeenCalledWith(key, expect.anything())
  expect(reads.mock.calls.filter(([name]) => name === key)).toHaveLength(1)
})

it('keeps the original version and backup if the live database is too new to migrate', async () => {
  await populate(1)
  const backup = localStorage.getItem('zzz_extraDatabase_1')
  const storage = new DBLocalStorage(localStorage)
  storage.setDBVersion(999)
  expect(() => new ZzzDatabase(1, storage)).toThrow('not supported')
  expect(storage.getDBVersion()).toBe(999)
  expect(localStorage.getItem('zzz_extraDatabase_1')).toBe(backup)
})

it.each(slots)(
  'opens slot %i twice without reading the other inventories until Settings',
  async (active) => {
    await populate(active)
    const reads = vi.spyOn(Storage.prototype, 'getItem')
    const home = openApp()
    expect(summary(home.result.current.database)).toEqual([
      `Inventory ${active}`,
      1,
      active,
      1,
    ])
    home.unmount()

    const reload = openApp()
    expect(summary(reload.result.current.database)).toEqual([
      `Inventory ${active}`,
      1,
      active,
      1,
    ])
    for (const slot of slots)
      if (slot !== active)
        expect(reads).not.toHaveBeenCalledWith(`zzz_extraDatabase_${slot}`)

    expect(reload.result.current.databases.map(summary)).toEqual(
      slots.map((slot) => [`Inventory ${slot}`, 1, slot, 1])
    )
    reload.unmount()
  }
)

/** Opens the app like a separate tab, with its own copy of every module. */
async function openTab() {
  vi.resetModules()
  const { DatabaseProvider, useDatabaseContext, useOutdated } = await import(
    '@genshin-optimizer/zzz/db-ui'
  )
  const { applyBuildEquip, getSlotSummary, planBuildEquip, slotAccount } =
    await import('@genshin-optimizer/zzz/db')
  const { loadBackupCodec } = await import('@genshin-optimizer/common/util')
  await loadBackupCodec()
  const tab = renderHook(
    () => ({
      ...useDatabaseContext(),
      outdated: useOutdated(),
      applyBuildEquip,
      getSlotSummary,
      planBuildEquip,
      slotAccount,
    }),
    { wrapper: DatabaseProvider }
  )
  onTestFinished(tab.unmount)
  return tab
}

/**
 * What a later release does when it opens the saved databases. As text, this
 * version would come before the current one.
 */
function updateElsewhere() {
  localStorage.setItem('zzz_db_ver', '10')
}

describe('in a tab that is older than the saved data', () => {
  it('does not save a squad edit, and notices without hearing from the other tab', async () => {
    await populate(1)
    const { result } = await openTab()
    const { database } = result.current
    act(() => saveBuild(database as unknown as ZzzDatabase))
    expect(result.current.outdated).toBe(false)
    updateElsewhere()
    const before = { ...localStorage }
    await act(async () => {
      database.teams.setTeammate('Anby', 'Nicole', 0)
    })
    expect({ ...localStorage }).toEqual(before)
    expect(result.current.outdated).toBe(true)
  })

  type Tab = Awaited<ReturnType<typeof openTab>>['result']['current']
  const actions: [string, (tab: Tab) => unknown][] = [
    [
      'renaming the active database',
      ({ database }) => database.dbMeta.set({ name: 'Renamed' }),
    ],
    [
      'renaming an inactive database',
      ({ databases }) => {
        databases[1].dbMeta.set({ name: 'Renamed' })
        return databases[1].toExtraLocalDB()
      },
    ],
    [
      'changing display settings',
      ({ database }) => database.displayWengine.set({ showInventory: false }),
    ],
    [
      'resetting display settings',
      ({ database }) => database.displayWengine.clear(),
    ],
    [
      'equipping a disc',
      ({ database }) =>
        database.discs.set('zzz_disc_0', { location: 'Nicole' }),
    ],
    [
      'equipping a build',
      ({ applyBuildEquip, database, planBuildEquip }) => {
        const plan = planBuildEquip(database, 'Nicole', {
          wengineId: 'zzz_wengine_0',
          discIds: objKeyMap(allDiscSlotKeys, (slot) => `zzz_disc_1${slot}`),
        })!
        return applyBuildEquip(database, plan)
      },
    ],
    ['removing a disc', ({ database }) => database.discs.remove('zzz_disc_0')],
    [
      'removing a W-Engine',
      ({ database }) => database.wengines.remove('zzz_wengine_0'),
    ],
    ['removing an Agent', ({ database }) => database.chars.remove('Anby')],
    ['removing a squad', ({ database }) => database.teams.remove('Anby')],
    [
      'saving a search result',
      ({ database }) =>
        database.optConfigs.newOrSetGeneratedBuildList(
          database.optConfigs.keys[0],
          { buildDate: 12345, builds: [] }
        ),
    ],
    ['unlinking an account', ({ database }) => database.liveImport.unlink()],
    [
      'swapping slots',
      ({ database, databases, setDatabase }) => {
        databases[1].swapStorage(database)
        setDatabase(1, databases[1])
      },
    ],
    [
      'deleting the active database',
      async ({ database, setDatabase }) => {
        const empty = await deleteData(database)
        if (empty) setDatabase(0, empty)
      },
    ],
    [
      'deleting an inactive database',
      async ({ database, databases, setDatabase }) => {
        const empty = await deleteData(databases[1], database)
        if (empty) setDatabase(1, empty)
      },
    ],
    [
      'uploading a file',
      ({ databases, database }) => {
        const { importedDatabase } = previewZOOD(
          databases[1],
          { ...database.exportZOOD(), dbMeta: { name: 'Uploaded' } },
          false,
          false
        )
        return replaceWith(databases[1], importedDatabase, database)
      },
    ],
    [
      'importing a file',
      ({ database, databases }) =>
        importZOOD(database, databases[2].exportZOOD(), false, false),
    ],
    [
      'listing the databases',
      ({ databases, getSlotSummary }) =>
        slots.map((slot) => getSlotSummary(databases, slot - 1)),
    ],
    ['reloading the databases', ({ reloadDatabases }) => reloadDatabases?.()],
    ['hiding the tab', () => hideTab()],
    ['closing the tab', () => window.dispatchEvent(new Event('pagehide'))],
  ]
  it.each(actions)('changes nothing in storage when %s', async (_, action) => {
    await populate(1)
    const setup = new ZzzDatabase(1, new DBLocalStorage(localStorage))
    setup.chars.getOrCreate('Nicole')
    for (const slotKey of allDiscSlotKeys)
      setup.discs.set(`zzz_disc_1${slotKey}`, {
        setKey: 'FangedMetal',
        rarity: 'S',
        level: 0,
        slotKey,
        mainStatKey: discSlotToMainStatKeys[slotKey][0],
        substats: [],
        location: '',
        lock: false,
        trash: false,
      })
    localStorage.setItem(
      'zzz_liveImport',
      JSON.stringify({
        slot: 1,
        accountId: 'Europe:10000001',
        runId: 'run',
        captureSession: 1,
        seq: 1,
      })
    )
    localStorage.setItem('zzz_liveImport_ids', '{"disc:1":"zzz_disc_0"}')
    localStorage.setItem('zzzLiveImportBackup_2', '"original"')
    const { result } = await openTab()
    const { databases } = result.current
    // Leave edits for the backup that hiding or closing the tab makes.
    act(() => saveBuild(result.current.database as unknown as ZzzDatabase))
    expect(databases.map((db) => db.dbMeta.get().name)).toHaveLength(4)
    updateElsewhere()
    localStorage.removeItem('zzz_extraDatabaseSummary_3')
    const before = { ...localStorage }
    await act(async () => {
      await action(result.current)
    })
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect({ ...localStorage }).toEqual(before)
    expect(result.current.outdated).toBe(true)
  })

  // Reading them the usual way would remove them, and the newer version may
  // still understand them.
  it.each<[string, string, (tab: Tab) => unknown]>([
    [
      'the account of another slot',
      'zzz_slotAccount_2',
      ({ slotAccount }) => slotAccount(2, true),
    ],
    [
      'the pre-sync backup',
      'zzzLiveImportBackup_1',
      ({ database }) => database.liveImport.backupJSON(),
    ],
    [
      'the display settings of another slot',
      'zzz_slotDisplay_2',
      ({ databases }) => databases[1].dbMeta.get(),
    ],
  ])('leaves %s in place if it cannot read it', async (_, key, read) => {
    await populate(1)
    const { result } = await openTab()
    updateElsewhere()
    localStorage.setItem(key, 'from the future')
    const before = { ...localStorage }
    await act(async () => {
      read(result.current)
    })
    expect({ ...localStorage }).toEqual(before)
    expect(result.current.outdated).toBe(true)
  })

  it('checks saved targets and builds in memory only', async () => {
    await populate(1)
    saveOldTargets()
    const { result } = await openTab()
    const { database } = result.current
    updateElsewhere()
    const before = { ...localStorage }
    await act(async () => {
      expect(database.enableFormulaValidation(validation)).toBe(true)
      hideTab()
    })
    window.dispatchEvent(new Event('pagehide'))
    expect(database.needsFormulaValidation).toBe(false)
    expect(database.teams.get('Anby')?.frames[0].ref).toBeUndefined()
    expect(database.generatedBuildList.values[0].target).toBeUndefined()
    expect({ ...localStorage }).toEqual(before)
  })

  const storageEvent = (key: string) => () =>
    window.dispatchEvent(new StorageEvent('storage', { key }))
  it.each<[string, () => unknown]>([
    ['a new version', storageEvent('zzz_db_ver')],
    ['changed data', storageEvent('zzz_databaseRevision')],
    [
      'nothing until the player returns',
      () => document.dispatchEvent(new Event('visibilitychange')),
    ],
  ])('keeps the inventory it has when it hears of %s', async (_, hear) => {
    await populate(1)
    const { result } = await openTab()
    const { database } = result.current
    updateElsewhere()
    localStorage.setItem('zzz_databaseRevision', 'other')
    localStorage.setItem('zzz_dbIndex', '3')
    localStorage.setItem('zzz_team_Anby', '{"from":"the future"}')
    const before = { ...localStorage }
    await act(async () => {
      hear()
    })
    expect(result.current.outdated).toBe(true)
    expect(result.current.database === database).toBe(true)
    expect(database.dbMeta.get().name).toBe('Inventory 1')
    expect({ ...localStorage }).toEqual(before)
  })

  it('stays outdated if the stored version drops again', async () => {
    await populate(1)
    const version = localStorage.getItem('zzz_db_ver')!
    const { result } = await openTab()
    const { database } = result.current
    updateElsewhere()
    await act(async () => {
      database.dbMeta.set({ name: 'Renamed' })
    })
    localStorage.setItem('zzz_db_ver', version)
    const before = { ...localStorage }
    await act(async () => {
      expect(database.dbMeta.set({ name: 'Renamed' })).toBe(false)
      document.dispatchEvent(new Event('visibilitychange'))
      window.dispatchEvent(new Event('pagehide'))
    })
    expect({ ...localStorage }).toEqual(before)
    expect(result.current.outdated).toBe(true)
  })

  it.each(['finishes', 'is cut short'])(
    'drops an inactive edit if the update comes before its save %s',
    async (end) => {
      await populate(1)
      const { result } = await openTab()
      const inactive = result.current.databases[1]
      inactive.dbMeta.set({ name: 'Renamed' })
      const saved = inactive.toExtraLocalDB()
      updateElsewhere()
      const before = { ...localStorage }
      if (end === 'is cut short') window.dispatchEvent(new Event('pagehide'))
      await act(async () => {
        expect(await saved).toBe(false)
      })
      expect({ ...localStorage }).toEqual(before)
      expect(result.current.outdated).toBe(true)
    }
  )
})

/** Saves a target that no longer exists, for a squad and for its builds. */
function saveOldTargets() {
  const db = new ZzzDatabase(1, new DBLocalStorage(localStorage))
  saveBuild(db)
  const target = { sheet: 'stat', name: 'gone', dim: 'final' }
  for (const [key, change] of [
    ['zzz_team_Anby', (team: any) => (team.frames[0].ref = target)],
    [db.generatedBuildList.keys[0], (list: any) => (list.target = target)],
  ] as const) {
    const record = db.storage.get(key)
    change(record)
    db.storage.set(key, record)
  }
}

it('leaves saved targets to the reload in a stale tab of the same version', async () => {
  await populate(1)
  saveOldTargets()
  const { result } = await openTab()
  const { database } = result.current
  localStorage.setItem('zzz_databaseRevision', 'other')
  const before = { ...localStorage }
  expect(database.enableFormulaValidation(validation)).toBe(false)
  expect(database.needsFormulaValidation).toBe(true)
  expect({ ...localStorage }).toEqual(before)
  await act(async () => {
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'zzz_databaseRevision' })
    )
  })
  expect(result.current.database === database).toBe(false)
  expect(result.current.database.enableFormulaValidation(validation)).toBe(true)
  const saved = JSON.parse(localStorage.getItem('zzz_team_Anby')!)
  expect(saved.frames[0].ref).toBeUndefined()
})

it('reports no update to a tab that shares the saved format', async () => {
  await populate(1)
  const { result } = await openTab()
  const other = new ZzzDatabase(1, new DBLocalStorage(localStorage))
  other.dbMeta.set({ name: 'Elsewhere' })
  localStorage.setItem('zzz_databaseRevision', 'other')
  await act(async () => {
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'zzz_databaseRevision' })
    )
  })
  expect(result.current.outdated).toBe(false)
  expect(result.current.database.dbMeta.get().name).toBe('Elsewhere')
  await act(async () => {
    result.current.database.dbMeta.set({ name: 'Here' })
  })
  expect(JSON.parse(localStorage.getItem('zzz_dbMeta')!).name).toBe('Here')
  expect(result.current.outdated).toBe(false)
})
