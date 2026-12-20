import {
  DBLocalStorage,
  loadJsonOrB64GzipFromStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import { allWengineKeys } from '@genshin-optimizer/zzz/consts'
import { getSlotSummary, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { maxedDevWengine } from '@genshin-optimizer/zzz/db/devData'
import {
  DatabaseProvider,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const slots = [1, 2, 3, 4] as const
type Slot = (typeof slots)[number]

function populate(active: Slot) {
  for (const slot of slots) {
    const storage =
      slot === active ? new DBLocalStorage(localStorage) : new SandboxStorage()
    const db = new ZzzDatabase(slot, storage)
    db.dbMeta.set({ name: `Inventory ${slot}` })
    db.wengines.new({ ...maxedDevWengine(allWengineKeys[0]), location: 'Anby' })
    for (let i = 0; i < slot; i++)
      db.discs.new({
        setKey: 'FangedMetal',
        rarity: 'S',
        level: 0,
        slotKey: '1',
        mainStatKey: 'hp',
        substats: [],
        location: i === 0 ? 'Anby' : '',
        lock: false,
        trash: false,
      })
    db.toExtraLocalDB()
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
  db.teams.setFrame0('Anby', {
    ref: { sheet: 'stat', name: 'atk', dim: 'final' },
  })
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

it('opens and closes a backed-up slot without running the backup codec or writing a tab marker', () => {
  populate(2)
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

it('waits for a quiet second before idle backup and never decodes the previous snapshot', () => {
  populate(1)
  vi.useFakeTimers()
  vi.stubGlobal('requestIdleCallback', (callback: () => void) =>
    window.setTimeout(callback, 50)
  )
  vi.stubGlobal('cancelIdleCallback', window.clearTimeout)
  const app = openApp()
  const { database } = app.result.current
  const decode = vi.spyOn(window, 'atob')
  const writes = vi.spyOn(Storage.prototype, 'setItem')
  const backups = () =>
    writes.mock.calls.filter(([key]) => key === 'zzz_extraDatabase_1').length
  database.dbMeta.set({ name: 'First' })
  vi.advanceTimersByTime(900)
  database.dbMeta.set({ name: 'Second' })
  vi.advanceTimersByTime(1000)
  expect(backups()).toBe(0)
  // An edit between idle scheduling and execution also restarts the delay.
  saveBuild(database)
  vi.advanceTimersByTime(1000)
  expect(backups()).toBe(0)
  vi.advanceTimersByTime(50)
  app.unmount()
  expect(backups()).toBe(1)
  expect(decode).not.toHaveBeenCalled()
  expectSavedBuild(recover(1))
})

it('defers the active backup until idle and flushes later edits on page hide', () => {
  populate(2)
  vi.useFakeTimers()
  const reads = vi.spyOn(Storage.prototype, 'getItem')
  const app = openApp()
  expect(reads).not.toHaveBeenCalledWith('zzz_extraDatabase_2')
  const { database } = app.result.current
  database.dbMeta.set({ name: 'Idle' })
  vi.runOnlyPendingTimers()
  expect(recover(2).dbMeta.get().name).toBe('Idle')
  saveBuild(database)
  window.dispatchEvent(new Event('pagehide'))
  expectSavedBuild(recover(2))
  app.unmount()
})

it('reuses unchanged gear JSON while backing up new edits to the same slot', () => {
  populate(2)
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

it('preserves pending edits when another tab opens and switches slots before idle', () => {
  populate(1)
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

it('keeps a clean slot clean when an equipment patch is rejected', () => {
  populate(1)
  const app = openApp()
  const { database } = app.result.current
  const before = database.dbMeta.get()
  const encode = vi.spyOn(window, 'btoa')
  expect(database.wengines.set('missing', () => ({ lock: true }))).toBe(false)
  app.unmount()
  expect(database.dbMeta.get()).toBe(before)
  expect(encode).not.toHaveBeenCalled()
})

it('persists display preferences without editing the inventory or scheduling a backup', () => {
  populate(1)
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

it('retains per-slot filters through a swap and reload without recompressing inventory', () => {
  populate(1)
  const app = openApp()
  const { database, databases, setDatabase } = app.result.current
  const encode = vi.spyOn(window, 'btoa')
  database.displayWengine.set({ showInventory: false })
  act(() => {
    databases[1].swapStorage(database)
    setDatabase(1, databases[1])
  })
  app.unmount()
  const reload = openApp()
  const { databases: saved } = reload.result.current
  expect(saved[1].displayWengine.get().showInventory).toBe(true)
  expect(saved[0].displayWengine.get().showInventory).toBe(false)
  reload.unmount()
  expect(encode).not.toHaveBeenCalled()
})

it('does not overwrite a newer slot name with a cached metadata patch from a stale tab', () => {
  populate(1)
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

it('keeps new work in a slot when an older tab closes before the storage notification', () => {
  populate(1)
  const standby = openApp()
  const owner = openApp()
  saveBuild(owner.result.current.database)
  owner.unmount()
  standby.unmount()
  expectSavedBuild(recover(1))
})

it.each(['idle', 'pagehide'])(
  'does not back up a previous tab’s stale inventory on %s after a slot switch',
  (event) => {
    populate(1)
    vi.useFakeTimers()
    const standby = openApp()
    const owner = openApp()
    const { database, databases, setDatabase } = owner.result.current
    saveBuild(database)
    act(() => {
      databases[1].swapStorage(database)
      setDatabase(1, databases[1])
    })
    owner.unmount()
    if (event === 'idle') vi.runOnlyPendingTimers()
    else window.dispatchEvent(new Event('pagehide'))
    expectSavedBuild(recover(1))
    expect(summary(recover(2))).toEqual(['Inventory 2', 1, 2, 1])
    standby.unmount()
  }
)

it('rejects late solver results before and after a tab refresh or slot swap', async () => {
  populate(1)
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

it('retries a failed backup before releasing live storage to another slot', () => {
  populate(1)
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

it('keeps backing up metadata edits after a reset', () => {
  const app = openApp()
  const { database } = app.result.current
  database.clear()
  database.toExtraLocalDB()
  database.dbMeta.set({ name: 'New inventory' })
  window.dispatchEvent(new Event('pagehide'))
  expect(recover(1).dbMeta.get().name).toBe('New inventory')
  app.unmount()
})

it('refreshes the backup for team and build edits that leave the inventory counts unchanged', () => {
  populate(2)
  const app = openApp()
  saveBuild(app.result.current.database)
  const expected = normalizedExport(app.result.current.database)
  app.unmount()

  const reload = openApp()
  expect(normalizedExport(reload.result.current.database)).toEqual(expected)
  expectSavedBuild(reload.result.current.database)
  reload.unmount()
  const recovered = recover(2)
  expectSavedBuild(recovered)
  expect(normalizedExport(recovered)).toEqual(expected)
})

it('decodes compressed backups without first parsing base64 as JSON', () => {
  populate(1)
  const key = 'zzz_extraDatabase_1'
  const raw = localStorage.getItem(key)
  const parse = vi.spyOn(JSON, 'parse')
  const snapshot = loadJsonOrB64GzipFromStorage(key)
  expect(parse.mock.calls.some(([input]) => input === raw)).toBe(false)
  localStorage.setItem(key, `  ${JSON.stringify(snapshot)}`)
  expect(loadJsonOrB64GzipFromStorage(key)).toEqual(snapshot)
})

it('rebuilds an unreadable active backup from its live inventory', () => {
  populate(2)
  localStorage.setItem('zzz_extraDatabase_2', 'damaged backup')
  const app = openApp()
  expect(summary(app.result.current.database)).toEqual(['Inventory 2', 1, 2, 1])
  app.unmount()
  expect(summary(recover(2))).toEqual(['Inventory 2', 1, 2, 1])
})

it.each([1, 2] as const)(
  'imports into slot %i, resets only that inventory and restores its exported backup',
  (slot) => {
    populate(1)
    const index = slot - 1
    const app = openApp()
    const { databases, setDatabase } = app.result.current
    const source = databases[3]
    saveBuild(source)
    source.toExtraLocalDB()
    const expected = normalizedExport(source)
    const target = databases[index]
    const storage = new SandboxStorage()
    storage.copyFrom(target.storage)
    const preview = new ZzzDatabase(slot, storage)
    preview.importZOOD(
      JSON.parse(JSON.stringify(source.exportZOOD())),
      false,
      false
    )
    expect(summary(target)).toEqual([`Inventory ${slot}`, 1, slot, 1])
    act(() => {
      expect(target.replaceWith(preview, app.result.current.database)).toBe(
        true
      )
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
    imported.clear()
    imported.toExtraLocalDB()
    reload.unmount()

    const afterReset = openApp()
    const empty = afterReset.result.current.databases[index]
    expect(summary(empty)).toEqual([`Database ${slot}`, 0, 0, 0])
    expect(normalizedExport(afterReset.result.current.databases[3])).toEqual(
      expected
    )
    empty.importZOOD(JSON.parse(backup), false, false)
    empty.toExtraLocalDB()
    afterReset.unmount()

    const restored = openApp()
    const recovered = restored.result.current.databases[index]
    expect(normalizedExport(recovered)).toEqual(expected)
    expectSavedBuild(recovered)
    restored.unmount()
  }
)

it('rejects a replaced slot if the active generation changes during compression', () => {
  populate(1)
  const app = openApp()
  const { database } = app.result.current
  const { importedDatabase } = database.previewZOOD(
    database.exportZOOD(),
    false,
    false
  )
  importedDatabase.dbMeta.set({ name: 'Stale' })
  const before = localStorage.getItem('zzz_extraDatabase_1')
  const encode = window.btoa.bind(window)
  vi.spyOn(window, 'btoa').mockImplementationOnce((text) => {
    localStorage.setItem('zzz_databaseRevision', 'other-tab')
    return encode(text)
  })
  expect(database.replaceWith(importedDatabase)).toBe(false)
  app.unmount()
  expect(localStorage.getItem('zzz_extraDatabase_1')).toBe(before)
  expect(
    new ZzzDatabase(1, new DBLocalStorage(localStorage)).dbMeta.get().name
  ).toBe('Inventory 1')
})

it('restores the original slot after a replacement backup fails', () => {
  populate(3)
  const app = openApp()
  const { database } = app.result.current
  const before = database.exportZOOD()
  const { importedDatabase } = database.previewZOOD(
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
  expect(() => database.replaceWith(importedDatabase)).toThrow('Storage full')
  expect(database.isActive()).toBe(true)
  expect(
    new ZzzDatabase(3, new DBLocalStorage(localStorage)).exportZOOD()
  ).toEqual(before)
  app.unmount()
})

it('swaps slots without rewriting shared equipment and retains both exports', () => {
  populate(1)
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

it('switches inventories without opening unrelated slots and retains edits on both sides', () => {
  populate(1)
  const reads = vi.spyOn(Storage.prototype, 'getItem')
  const app = openApp()
  const { database, databases, setDatabase } = app.result.current
  const target = databases[3]
  saveBuild(database)
  const expected = normalizedExport(database)
  target.dbMeta.set({ name: 'Fourth' })
  target.toExtraLocalDB()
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

it('reads inactive names, edit times and counts without accessing their backups', () => {
  populate(1)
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

it('backfills missing or malformed summaries once, preserving legacy backups', () => {
  populate(1)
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

it('preserves all four saved snapshots on an unchanged visit, including Settings', () => {
  populate(3)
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

it('migrates a legacy inactive snapshot once, when Settings first reads it', () => {
  populate(1)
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

it('keeps the original version and backup if the live database is too new to migrate', () => {
  populate(1)
  const backup = localStorage.getItem('zzz_extraDatabase_1')
  const storage = new DBLocalStorage(localStorage)
  storage.setDBVersion(999)
  expect(() => new ZzzDatabase(1, storage)).toThrow('not supported')
  expect(storage.getDBVersion()).toBe(999)
  expect(localStorage.getItem('zzz_extraDatabase_1')).toBe(backup)
})

it.each(slots)(
  'opens slot %i twice without reading the other inventories until Settings',
  (active) => {
    populate(active)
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
