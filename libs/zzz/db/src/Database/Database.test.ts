import {
  createTestDBStorage,
  createTestSandboxStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import type { IDisc } from '@genshin-optimizer/zzz/schema'
import { zzzSource } from '../Interfaces'
import { applyBuildEquip, planBuildEquip } from './buildEquip'
import { ZzzDatabase } from './Database'
import { initialWengine } from './DataManagers/WengineDataManager'
import { currentDBVersion } from './migrate'
import { deleteData, replaceWith } from './slotCopy'
import { importZOOD, prepareZOODPreview, previewZOOD } from './upload'
import { content, stopClock, upload } from './uploadTestUtils'

const testDatabaseJson = {
  format: 'ZOD',
  dbVersion: currentDBVersion,
  source: zzzSource,
  version: 1 as const,
  characters: [{ key: 'Anby', level: 1, ascension: 0, core: 0, skill: {} }],
  discs: [],
  wengines: [],
  charMetas: [],
  generatedBuildList: [],
  optConfigs: [],
  teams: [
    {
      id: 'Anby',
      teammates: [{ characterKey: 'Anby' }],
      frames: [
        {
          ref: { sheet: 'stat', name: 'atk', dim: 'final' },
          multiplier: 1,
          critMode: 'avg',
          bonusStats: [],
          conditionals: [],
          enemyStats: [],
        },
      ],
      enemyDef: 953,
      enemyStunMultiplier: 150,
    },
  ],
}

const disc: IDisc = {
  setKey: 'AstralVoice',
  rarity: 'S',
  slotKey: '4',
  mainStatKey: 'hp_',
  level: 2,
  substats: [
    { key: 'atk_', upgrades: 1 },
    { key: 'def_', upgrades: 1 },
    { key: 'crit_', upgrades: 1 },
  ],
  location: '',
  lock: false,
  trash: false,
}

const upgraded: IDisc = {
  ...disc,
  level: 3,
  substats: [...disc.substats, { key: 'crit_dmg_', upgrades: 1 }],
}

function savedBuild(id: string) {
  return {
    value: 100,
    discIds: {
      '1': undefined,
      '2': undefined,
      '3': undefined,
      '4': id,
      '5': undefined,
      '6': undefined,
    },
  }
}

describe('cold hydration', () => {
  it('rejects missing and unknown Agent and W-Engine keys', () => {
    const db = new ZzzDatabase(1, createTestSandboxStorage())
    for (const row of [null, [], false, 1, 'bad', {}, { key: 'unknown' }]) {
      expect(db.chars.validate(row)).toBeUndefined()
      expect(db.wengines.validate(row)).toBeUndefined()
    }
  })

  it('normalizes legacy and malformed rows in storage key order', () => {
    const db = new ZzzDatabase(1, createTestSandboxStorage())
    const agent = db.chars.validate({
      key: 'Anby',
      ascension: 3,
      skill: {},
      level: 50,
      mindscape: 999,
      core: Number.POSITIVE_INFINITY,
      basic: '2',
      dodge: 4,
      chain: 6,
      special: 7,
      assist: 999,
      potential: -1,
    })
    expect(JSON.stringify(agent)).toBe(
      JSON.stringify({
        key: 'Anby',
        level: 50,
        promotion: 4,
        mindscape: 0,
        core: 0,
        dodge: 4,
        basic: 1,
        chain: 6,
        special: 7,
        assist: 9,
        potential: 0,
      })
    )
    const engine = db.wengines.validate({
      key: 'TheRestrained',
      level: 61,
      phase: 0,
      modification: '2',
      location: 'unknown',
      lock: 1,
    })
    expect(JSON.stringify(engine)).toBe(
      JSON.stringify({
        key: 'TheRestrained',
        level: 1,
        phase: 1,
        modification: 0,
        location: '',
        lock: false,
      })
    )
  })

  it('initializes an empty sandbox directly at the current version', () => {
    const storage = createTestSandboxStorage()
    const versions = vi.spyOn(storage, 'setDBVersion')
    const db = new ZzzDatabase(2, storage)
    expect(db.dbVer).toBe(currentDBVersion)
    expect(versions.mock.calls).toEqual([[currentDBVersion]])
    expect(new ZzzDatabase(2, storage).exportZOOD()).toEqual(db.exportZOOD())
  })

  it('repairs malformed and stale records once, preserving clean neighbors', () => {
    const storage = createTestSandboxStorage()
    const db = new ZzzDatabase(1, storage)
    const clean = db.discs.new(disc)
    storage.set('zzz_disc_changed', { ...disc, level: 99, location: 'Anby' })
    storage.setString('zzz_disc_invalid', '{')
    storage.set('zzz_dbMeta', { lastEdit: 123 })
    storage.set('zzz_character_Anby', { key: 'Anby', equippedWengine: 'gone' })
    const writes = vi.spyOn(storage, 'setString')
    const repaired = new ZzzDatabase(1, storage)
    expect(repaired.dbMeta.get()).toEqual({
      name: 'Database 1',
      lastEdit: 123,
    })
    expect(repaired.discs.keys).toEqual([clean, 'zzz_disc_changed'])
    expect(repaired.chars.get('Anby')?.equippedDiscs['4']).toBe(
      'zzz_disc_changed'
    )
    expect(storage.get('zzz_disc_changed').level).toBe(0)
    expect(storage.getString('zzz_disc_invalid')).toBeUndefined()
    expect(writes.mock.calls.map(([key]) => key)).toEqual([
      'zzz_character_Anby',
      'zzz_disc_changed',
      'zzz_dbMeta',
    ])
    writes.mockClear()
    expect(new ZzzDatabase(1, storage).exportZOOD()).toEqual(
      repaired.exportZOOD()
    )
    expect(writes).not.toHaveBeenCalled()
  })

  it('restores frozen equipment in one pass without rewriting clean records', () => {
    const storage = createTestSandboxStorage()
    const db = new ZzzDatabase(2, storage)
    const discId = db.discs.new({ ...disc, location: 'Anby' })
    const wengineId = db.wengines.new({
      key: 'TheRestrained',
      level: 60,
      phase: 5,
      modification: 1,
      location: 'Anby',
      lock: false,
    })
    db.teams.getOrCreate('Anby')
    const writes = vi.spyOn(storage, 'set')
    const rawWrites = vi.spyOn(storage, 'setString')
    const scans = vi.spyOn(storage, 'keys', 'get')
    const reloaded = new ZzzDatabase(2, storage)
    const anby = reloaded.chars.get('Anby')
    expect(anby?.equippedDiscs['4']).toBe(discId)
    expect(anby?.equippedWengine).toBe(wengineId)
    expect(Object.isFrozen(anby?.equippedDiscs)).toBe(true)
    const restored = reloaded.discs.get(discId)!
    expect(Object.isFrozen(restored)).toBe(true)
    expect(Object.isFrozen(restored.substats)).toBe(true)
    expect(restored.substats).toHaveLength(disc.substats.length)
    for (const stat of restored.substats)
      expect(Object.isFrozen(stat)).toBe(true)
    expect(writes).not.toHaveBeenCalled()
    expect(rawWrites).not.toHaveBeenCalled()
    expect(scans).toHaveBeenCalledTimes(1)
    expect(storage.get('zzz_character_Anby')).not.toHaveProperty(
      'equippedDiscs'
    )
    expect(storage.get('zzz_character_Anby')).not.toHaveProperty(
      'equippedWengine'
    )
  })
})

describe('bulk edits', () => {
  it('detaches removed equipment in one saved list update per inventory clear', () => {
    const db = new ZzzDatabase(1, createTestSandboxStorage())
    const builds = [disc, upgraded].map((d) => ({
      ...savedBuild(db.discs.new(d)),
      wengineId: db.wengines.new(initialWengine('TheRestrained')),
    }))
    const id = db.generatedBuildList.new({ builds, buildDate: 1 })
    const snapshots: unknown[] = []
    db.generatedBuildList.follow(id, () =>
      snapshots.push(
        db.generatedBuildList
          .get(id)
          ?.builds.map((b) => [b.discIds['4'], b.wengineId])
      )
    )
    db.discs.clear()
    db.wengines.clear()
    expect(snapshots).toEqual([
      [
        [undefined, builds[0].wengineId],
        [undefined, builds[1].wengineId],
      ],
      [
        [undefined, undefined],
        [undefined, undefined],
      ],
    ])
  })

  it('publishes the six-disc swap once and only retriggers the Agent for combat changes', () => {
    const db = new ZzzDatabase(1, createTestSandboxStorage())
    const discIds = objKeyMap(allDiscSlotKeys, (slotKey) => {
      const row = {
        ...disc,
        slotKey,
        mainStatKey: discSlotToMainStatKeys[slotKey][0],
        substats: [],
      }
      db.discs.new({ ...row, location: 'Anby' })
      return db.discs.new({ ...row, location: 'Nicole' })
    })
    const build = {
      value: 100,
      discIds,
      wengineId: db.wengines.new(initialWengine('TheRestrained')),
    }
    const snapshots: string[][] = []
    db.discs.followStore(() =>
      snapshots.push(
        db.discs.values.filter((d) => d.location === 'Anby').map((d) => d.id)
      )
    )
    const agents: (string | undefined)[] = []
    db.chars.followStore(() =>
      agents.push(db.chars.get('Anby')!.equippedWengine)
    )
    const plan = planBuildEquip(db, 'Anby', build)!
    expect(applyBuildEquip(db, plan)).toMatchObject({ agent: 'Anby' })
    expect(snapshots).toEqual([Object.values(build.discIds)])
    expect(db.chars.get('Anby')!.equippedDiscs).toEqual(build.discIds)
    db.discs.set(build.discIds['4'], { lock: true, trash: true })
    db.wengines.set(build.wengineId, { lock: true })
    expect(agents).toEqual([build.wengineId])
    db.discs.set(build.discIds['4'], { level: 1 })
    expect(agents).toHaveLength(2)
  })

  it('publishes one complete disc snapshot per merge and clear while counting each imported row', () => {
    const db = new ZzzDatabase(1, createTestSandboxStorage())
    const snapshots: number[] = []
    db.discs.followStore(() => snapshots.push(db.discs.values.length))
    const result = importZOOD(
      db,
      { ...testDatabaseJson, discs: [disc, upgraded], teams: [] },
      false,
      false
    )
    expect(result.discs.new).toHaveLength(2)
    db.discs.clear()
    expect(snapshots).toEqual([2, 0])
  })

  it('timestamps Agent deletion once after returning all equipment to inventory', () => {
    const db = new ZzzDatabase(1, createTestSandboxStorage())
    const discId = db.discs.new({ ...disc, location: 'Anby' })
    const engine = db.wengines.new({
      ...initialWengine('TheVault'),
      location: 'Anby',
    })
    const edits: unknown[] = []
    db.dbMeta.follow(() => {
      edits.push([
        db.chars.get('Anby'),
        db.discs.get(discId)?.location,
        db.wengines.get(engine)?.location,
      ])
    })
    db.chars.remove('Anby')
    expect(edits).toEqual([[undefined, '', '']])
  })

  it('timestamps each equipment swap once, after both copies move', () => {
    const db = new ZzzDatabase(1, createTestSandboxStorage())
    const first = db.discs.new({ ...disc, location: 'Anby' })
    const second = db.discs.new({ ...disc, location: 'Nicole' })
    const moves: string[][] = []
    db.dbMeta.follow(() => {
      moves.push([
        db.discs.get(first)!.location,
        db.discs.get(second)!.location,
      ])
    })
    db.discs.set(first, { location: 'Nicole' })
    expect(moves).toEqual([['Nicole', 'Anby']])
  })

  it('scans a reserved block only once per import when allocating sparse IDs', () => {
    const db = new ZzzDatabase(1, createTestSandboxStorage())
    const reserved = new Set(
      Array.from({ length: 1000 }, (_, i) => `zzz_disc_${1000 + i}`)
    )
    let probes = 0
    const has = reserved.has.bind(reserved)
    reserved.has = (key) => {
      probes++
      return has(key)
    }
    for (let i = 0; i < 1000; i++) reserved.add(db.discs.generateKey(reserved))
    expect(reserved.size).toBe(2000)
    expect(has('zzz_disc_2999')).toBe(true)
    expect(probes).toBeLessThanOrEqual(3000)
    expect(db.discs.generateKey(new Set())).toBe('zzz_disc_0')
    expect(db.discs.new(disc)).toBe('zzz_disc_0')
  })

  it('timestamps a direct inventory clear once', () => {
    const db = new ZzzDatabase(1, createTestSandboxStorage())
    db.discs.new(disc)
    db.discs.new(upgraded)
    let edits = 0
    db.dbMeta.follow(() => edits++)
    db.discs.clear()
    expect(edits).toBe(1)
  })

  it('counts sparse IDs through reload and allocates new keys without replacing existing copies', () => {
    const storage = createTestSandboxStorage()
    const db = new ZzzDatabase(1, storage)
    db.discs.set('zzz_disc_2', disc)
    db.discs.set('zzz_disc_3', upgraded)
    const reloaded = new ZzzDatabase(1, storage)
    expect(reloaded.discs.size).toBe(2)
    expect(reloaded.discs.new(disc)).toBe('zzz_disc_4')
    expect(reloaded.discs.new(disc)).toBe('zzz_disc_5')
    reloaded.discs.set('zzz_disc_4', { lock: true })
    expect(reloaded.discs.size).toBe(4)
    reloaded.discs.remove('zzz_disc_4')
    expect(reloaded.discs.size).toBe(3)
    reloaded.discs.clear()
    expect(reloaded.discs.size).toBe(0)
    expect(reloaded.discs.new(disc)).toBe('zzz_disc_0')
  })

  it('resets metadata once when deleting and tracks later edits of the empty slot', async () => {
    const storage = createTestSandboxStorage()
    const db = new ZzzDatabase(3, storage)
    db.dbMeta.set({ name: 'Test', optCharKey: 'Anby' })
    db.discs.new(disc)
    db.discs.new(upgraded)
    const writes = vi.spyOn(storage, 'setString')
    const empty = (await deleteData(db)) as ZzzDatabase
    expect(
      writes.mock.calls.filter(([key]) => key === 'zzz_dbMeta')
    ).toHaveLength(1)
    const { dbMeta } = new ZzzDatabase(3, storage)
    expect(dbMeta.get()).toEqual({
      name: 'Database 3',
      lastEdit: expect.any(Number),
    })
    expect(dbMeta.get().lastEdit).toBeGreaterThan(0)
    const edits = vi.spyOn(storage, 'set')
    empty.displayDisc.set({ ascending: true })
    expect(edits.mock.calls.map(([key]) => key)).toEqual(['zzz_display_disc'])
    empty.discs.new(disc)
    expect(
      edits.mock.calls.filter(([key]) => key === 'zzz_dbMeta')
    ).toHaveLength(1)
  })

  it('announces new discs once and timestamps an import once, after all rows', () => {
    const db = new ZzzDatabase(1, createTestSandboxStorage())
    const events: string[] = []
    db.discs.followAny((_, reason) => events.push(reason))
    db.dbMeta.follow(() => events.push('meta'))
    const result = importZOOD(
      db,
      { ...testDatabaseJson, discs: [disc, upgraded] },
      false,
      false
    )
    expect(events).toEqual(['new', 'new', 'meta'])
    expect(result.discs.new).toHaveLength(2)
    expect(result.discs.update).toEqual([])
    expect(db.dbMeta.get().lastEdit).toBeGreaterThan(0)
    events.length = 0
    db.discs.set(db.discs.keys[0], { lock: true })
    expect(events.sort()).toEqual(['meta', 'update'])
  })
})

describe('Drive Disc import previews', () => {
  it('restores the remaining inventory if one rollback write fails', async () => {
    const storage = createTestSandboxStorage()
    const active = new ZzzDatabase(1, storage)
    const first = active.discs.new(disc)
    const second = active.discs.new(upgraded)
    const before = storage.getString(first)
    const preview = new ZzzDatabase(1, createTestSandboxStorage())
    const write = storage.setString.bind(storage)
    vi.spyOn(storage, 'setString').mockImplementation((key, value) => {
      if (key === second) throw new Error('restore failed')
      if (key !== first && !storage.getString(second))
        throw new Error('write failed')
      write(key, value)
    })
    await expect(replaceWith(active, preview)).rejects.toThrow(
      'Database rollback failed'
    )
    expect(storage.getString(first)).toBe(before)
  })

  it('keeps inventory order across a reversed upload, reload and backup', async () => {
    const storage = createTestSandboxStorage()
    const active = new ZzzDatabase(1, storage)
    const first = active.discs.new({ ...disc, location: 'Anby' })
    const second = active.discs.new({ ...disc, setKey: 'SwingJazz' })
    const removed = active.discs.new(upgraded)
    const { importedDatabase: preview } = previewZOOD(
      active,
      {
        ...testDatabaseJson,
        teams: [],
        characters: [],
        discs: [active.discs.get(second)!, active.discs.get(first)!],
      },
      false,
      false
    )
    expect(preview.discs.keys).toEqual([first, second])
    const expected = preview.exportZOOD()
    const writes = vi.spyOn(storage, 'setString')
    const removals = vi.spyOn(storage, 'remove')
    expect(await replaceWith(active, preview)).toBe(true)
    expect(removals.mock.calls).toEqual([[removed]])
    expect(writes.mock.calls.map(([key]) => key)).not.toContain(first)
    expect(writes.mock.calls.map(([key]) => key)).not.toContain(second)
    expect(new ZzzDatabase(1, storage).exportZOOD()).toEqual(expected)
    expect(
      new ZzzDatabase(
        1,
        new SandboxStorage(ZzzDatabase.loadBackup(1))
      ).exportZOOD()
    ).toEqual(expected)

    // A replacement using the freed ID belongs at the end of the inventory.
    preview.discs.remove(first)
    preview.discs.set(first, upgraded)
    expect(preview.discs.keys).toEqual([second, first])
    expect(new ZzzDatabase(1, storage).exportZOOD()).toEqual(
      preview.exportZOOD()
    )
  })

  it('removes ordered discs without enumerating storage and appends reused IDs on reload', async () => {
    const storage = createTestSandboxStorage()
    const active = new ZzzDatabase(1, storage)
    const [a, b, c, d] = Array.from({ length: 4 }, () => active.discs.new(disc))
    // An earlier version could save an order different from storage order.
    storage.set('zzz_recordOrder', [d, a, c, b])
    const ordered = new ZzzDatabase(1, storage)
    const { importedDatabase } = previewZOOD(
      ordered,
      { ...testDatabaseJson, teams: [], discs: active.discs.values.slice() },
      false,
      false
    )
    expect(importedDatabase.discs.keys).toEqual([d, a, c, b])
    expect(await replaceWith(ordered, importedDatabase)).toBe(true)
    const scans = vi.spyOn(storage, 'keys', 'get')
    importedDatabase.discs.remove(a)
    importedDatabase.discs.set(a, upgraded)
    expect(scans).not.toHaveBeenCalled()
    const reloaded = new ZzzDatabase(1, storage)
    expect(reloaded.discs.keys).toEqual([d, c, b, a])
    scans.mockClear()
    reloaded.discs.remove(c)
    reloaded.discs.set(c, disc)
    expect(scans).not.toHaveBeenCalled()
    expect(new ZzzDatabase(1, storage).discs.keys).toEqual([d, b, a, c])
  })

  it('validates each uploaded row once across options and isolates subsequent input edits', () => {
    const db = new ZzzDatabase(1, createTestSandboxStorage())
    const row = structuredClone(disc)
    const input = {
      ...testDatabaseJson,
      discs: [
        row,
        { ...disc, substats: [{ key: 'hp_' as const, upgrades: 1 }] },
      ],
    }
    const validate = vi.spyOn(db.discs, 'validate')
    const preview = prepareZOODPreview(db, input)
    row.substats[0].key = 'hp_'
    for (const keep of [false, true])
      for (const ignore of [false, true]) {
        const { importedDatabase, importResult } = preview(keep, ignore)
        expect(importResult.discs.invalid).toHaveLength(1)
        expect(importedDatabase.discs.values[0].substats[0].key).toBe('atk_')
      }
    expect(validate).toHaveBeenCalledTimes(2)
    expect(
      previewZOOD(db, input, false, false).importResult.discs.invalid
    ).toHaveLength(2)
    expect(db.discs.size).toBe(0)
  })

  it('round-trips an unchanged match, upgrade, collision and invalid row under every import option', async () => {
    for (const keep of [false, true])
      for (const ignore of [false, true]) {
        const storage = createTestSandboxStorage()
        const db = new ZzzDatabase(1, storage)
        const spare = db.discs.new({ ...disc, setKey: 'SwingJazz' })
        const equipped = db.discs.new({ ...disc, location: 'Anby' })
        const lower = db.discs.new(disc)
        const input = {
          ...testDatabaseJson,
          teams: [],
          discs: [
            { ...disc, location: 'Anby' as const, id: equipped },
            { ...upgraded, id: lower },
            { ...disc, setKey: 'WoodpeckerElectro' as const, id: spare },
            { ...disc, substats: [{ key: 'hp_' as const, upgrades: 1 }] },
          ],
        }
        const {
          importedDatabase: preview,
          importResult: { discs, discIds },
        } = previewZOOD(db, input, keep, ignore)
        expect(discs.unchanged).toHaveLength(ignore ? 0 : 1)
        expect(discs.upgraded).toHaveLength(ignore ? 0 : 1)
        expect(discs.invalid).toHaveLength(1)
        expect(discs.new).toHaveLength(ignore ? 3 : 1)
        expect(discs.remove).toHaveLength(keep || ignore ? 0 : 1)
        expect(preview.discs.keys).toHaveLength(ignore ? 6 : keep ? 4 : 3)
        expect(preview.discs.size).toBe(preview.discs.keys.length)
        const expected = preview.exportZOOD()
        await replaceWith(db, preview)
        const reloaded = new ZzzDatabase(1, storage)
        expect(reloaded.exportZOOD()).toEqual(expected)
        expect(discIds.get(equipped)).toBe(ignore ? 'zzz_disc_3' : equipped)
        expect(discIds.get(lower)).toBe(ignore ? 'zzz_disc_4' : lower)
        expect(reloaded.chars.get('Anby')?.equippedDiscs['4']).toBe(
          discIds.get(equipped)
        )
        expect(reloaded.discs.get(discIds.get(lower))?.level).toBe(3)
        expect(reloaded.discs.get(lower)?.level).toBe(ignore ? disc.level : 3)
        if (keep || ignore)
          expect(reloaded.discs.get(spare)?.setKey).toBe('SwingJazz')
        expect(reloaded.discs.get(discIds.get(spare))?.setKey).toBe(
          'WoodpeckerElectro'
        )
      }
  })

  it('keeps identical copies in place without storage writes or equipment churn', () => {
    const storage = createTestSandboxStorage()
    const db = new ZzzDatabase(1, storage)
    const id = db.discs.new({ ...disc, location: 'Anby' })
    const before = db.discs.get(id)
    const agent = db.chars.get('Anby')
    const keys = db.discs.keys
    const writes = vi.spyOn(storage, 'set')
    const removals = vi.spyOn(storage, 'remove')
    const input = {
      ...testDatabaseJson,
      characters: [],
      discs: [disc],
      teams: [],
    }
    for (const keep of [true, false]) {
      const { importedDatabase, importResult } = previewZOOD(
        db,
        input,
        keep,
        false
      )
      expect(importedDatabase.discs.get(id)).toBe(before)
      expect(importResult.discs).toMatchObject({
        new: [],
        update: [],
        unchanged: [disc],
        upgraded: [],
        remove: [],
      })
      expect(importZOOD(db, input, keep, false)).toEqual(importResult)
      expect(db.discs.get(id)).toBe(before)
      expect(db.discs.keys).toBe(keys)
      expect(db.chars.get('Anby')).toBe(agent)
    }
    expect(writes).not.toHaveBeenCalled()
    expect(removals).not.toHaveBeenCalled()
  })

  it('keeps new gear in memory until confirmation and persists subsequent sandbox edits', async () => {
    const storage = new SandboxStorage()
    const active = new ZzzDatabase(1, storage)
    const engine = { ...initialWengine('TheRestrained'), id: 'zzz_wengine_0' }
    const { importedDatabase: preview } = previewZOOD(
      active,
      { ...testDatabaseJson, discs: [disc], wengines: [engine] },
      false,
      false
    )
    const [id] = preview.discs.keys
    expect(preview.storage.getString(id)).toBeUndefined()
    expect(preview.storage.getString(engine.id)).toBeUndefined()
    expect(await replaceWith(active, preview)).toBe(true)
    preview.discs.set(id, { lock: true })
    preview.wengines.set(engine.id, { lock: true })
    const reloaded = new ZzzDatabase(1, storage)
    expect(reloaded.discs.get(id)).toEqual({ ...disc, id, lock: true })
    expect(reloaded.wengines.get(engine.id)).toEqual({ ...engine, lock: true })
  })

  it('shares frozen records without reading storage and isolates subsequent edits', () => {
    const storage = createTestSandboxStorage()
    const active = new ZzzDatabase(2, storage)
    const id = active.discs.new({ ...disc, location: 'Anby' })
    active.dbMeta.set({ name: 'Main' })
    active.teams.getOrCreate('Anby')
    active.teams.setBonusStat('Anby', { q: 'atk', qt: 'base' }, 12, false)
    storage.setString('zzz_extraDatabase_4', 'unrelated compressed backup')
    const reads = vi.spyOn(storage, 'entries', 'get')
    const readKey = vi.spyOn(storage, 'getString')
    const { importedDatabase: preview } = previewZOOD(
      active,
      { ...testDatabaseJson, teams: [], discs: [] },
      true,
      false
    )
    expect(reads).not.toHaveBeenCalled()
    expect(readKey).not.toHaveBeenCalled()
    expect(preview.storage.getString('zzz_extraDatabase_4')).toBeUndefined()
    expect(preview.discs.get(id)).toBe(active.discs.get(id))
    expect(preview.dbMeta.get()).toBe(active.dbMeta.get())
    expect(preview.teams.get('Anby')).toBe(active.teams.get('Anby'))
    const tag = preview.teams.get('Anby')!.frames[0].bonusStats[0].tag
    expect(Object.isFrozen(tag)).toBe(true)
    expect(preview.discs.size).toBe(1)
    preview.discs.set(id, (value) => {
      value.substats[0].upgrades = 2
      value.location = 'Nicole'
    })
    expect(preview.discs.get(id)?.substats[0].upgrades).toBe(2)
    expect(preview.chars.get('Nicole')?.equippedDiscs['4']).toBe(id)
    expect(preview.dbMeta.get().name).toBe('Main')
    expect(active.discs.get(id)?.substats[0].upgrades).toBe(1)
    expect(active.chars.get('Anby')?.equippedDiscs['4']).toBe(id)
    expect(active.chars.get('Nicole')).toBeUndefined()
  })

  it('preserves inventory, equipment and saved builds when every scanned disc is invalid', () => {
    const storage = createTestSandboxStorage()
    const active = new ZzzDatabase(1, storage)
    const equipped = active.discs.new({ ...disc, location: 'Anby' })
    const spare = active.discs.new({ ...disc, setKey: 'SwingJazz' })
    const listId = active.generatedBuildList.new({
      builds: [savedBuild(equipped), savedBuild(spare)],
      buildDate: 1,
    })
    const file = JSON.parse(
      '{"format":"ZOOD","version":1,"source":"Scanner","discs":[null]}'
    )
    const { importResult, importedDatabase } = previewZOOD(
      active,
      file,
      false,
      false
    )
    expect(importResult.discs).toMatchObject({
      import: 1,
      invalid: [null],
      beforeMerge: 2,
      notInImport: 2,
      remove: [],
    })
    expect(importZOOD(active, file, false, false)).toEqual(importResult)
    for (const db of [importedDatabase, active, new ZzzDatabase(1, storage)]) {
      expect(db.discs.keys).toEqual([equipped, spare])
      expect(db.chars.get('Anby')?.equippedDiscs['4']).toBe(equipped)
      expect(db.generatedBuildList.get(listId)?.builds).toEqual([
        savedBuild(equipped),
        savedBuild(spare),
      ])
    }
  })

  it('ignores equipment on an invalid row when a valid scan omits locations', async () => {
    const storage = createTestSandboxStorage()
    const active = new ZzzDatabase(1, storage)
    const equipped = active.discs.new({ ...disc, location: 'Anby' })
    const spare = active.discs.new({ ...disc, setKey: 'SwingJazz' })
    const listId = active.generatedBuildList.new({
      builds: [savedBuild(equipped)],
      buildDate: 1,
    })
    const invalid = {
      ...disc,
      location: 'Nicole',
      substats: [{ key: 'hp_', upgrades: 1 }],
    }
    const file = JSON.stringify({
      format: 'ZOOD',
      source: 'Scanner',
      version: 1,
      discs: [{ ...disc, location: undefined }, invalid],
    })
    const { importResult, importedDatabase } = previewZOOD(
      active,
      JSON.parse(file),
      false,
      false
    )
    expect(importResult.discs).toMatchObject({
      import: 2,
      invalid: [invalid],
      unchanged: [disc],
      remove: [{ id: spare }],
    })
    await replaceWith(active, importedDatabase)
    for (const db of [importedDatabase, new ZzzDatabase(1, storage)]) {
      expect(db.discs.keys).toEqual([equipped])
      expect(db.discs.get(equipped)?.location).toBe('Anby')
      expect(db.chars.get('Anby')?.equippedDiscs['4']).toBe(equipped)
      expect(db.generatedBuildList.get(listId)?.builds).toEqual([
        savedBuild(equipped),
      ])
    }
  })

  it('imports a read-only legacy scanner file without taking ownership of its rows or IDs', () => {
    const db = new ZzzDatabase(1, createTestSandboxStorage())
    const input = JSON.parse(
      JSON.stringify({
        ...testDatabaseJson,
        source: 'Scanner',
        dbVersion: 1,
        teams: [],
        characters: [],
        discs: [
          { ...disc, id: 'foreign', location: 'QingYi' },
          { ...disc, id: 'invalid', substats: [{ key: 'hp_', upgrades: 1 }] },
        ],
      })
    )
    const preview = prepareZOODPreview(db, input)
    input.discs[1].substats[0].upgrades = 2
    const invalid = preview(false, false).importResult.discs.invalid
    expect(invalid).toEqual([
      { ...disc, substats: [{ key: 'hp_', upgrades: 1 }] },
    ])
    Object.freeze(input.discs[0])
    Object.freeze(input)
    importZOOD(db, input, false, false)
    expect(db.discs.values).toMatchObject([
      { id: 'zzz_disc_0', location: 'Qingyi' },
    ])
    expect(input.discs[1].id).toBe('invalid')
  })

  it('previews every option from the same unmodified scanner file and leaves canceled changes isolated', () => {
    stopClock()
    const active = new ZzzDatabase(2, createTestSandboxStorage())
    const equipped = active.discs.new({ ...disc, location: 'AstraYao' })
    const missing = active.discs.new({ ...disc, setKey: 'SwingJazz' })
    const before = active.exportZOOD()
    const storageBefore = active.storage.entries
    const file = JSON.stringify({
      format: 'ZOOD',
      source: 'Scanner',
      version: 1,
      dbVersion: 1,
      discs: [
        { ...disc, id: missing, location: 'Astra' },
        { ...disc, substats: [{ key: 'hp_', upgrades: 1 }] },
      ],
    })
    const parsed = JSON.parse(file)
    for (const [keep, ignore] of [
      [false, false],
      [true, false],
      [true, true],
      [false, true],
      [false, false],
    ]) {
      const { importResult, importedDatabase } = previewZOOD(
        active,
        parsed,
        keep,
        ignore
      )
      const storage = createTestSandboxStorage()
      storage.copyFrom(active.storage)
      const fresh = new ZzzDatabase(2, storage)
      const expected = importZOOD(fresh, JSON.parse(file), keep, ignore)
      expect(importResult).toEqual(expected)
      expect(importResult.discs.invalid).toHaveLength(1)
      expect(importResult.discs.unchanged).toHaveLength(ignore ? 0 : 1)
      expect(importResult.discs.new).toHaveLength(ignore ? 1 : 0)
      expect(importResult.discs.notInImport).toBe(ignore ? 2 : keep ? 1 : 0)
      expect(importResult.discs.remove).toHaveLength(keep || ignore ? 0 : 1)
      expect(importedDatabase.dbIndex).toBe(2)
      expect(content(importedDatabase)).toEqual(content(fresh))
      expect(importedDatabase.chars.get('AstraYao')?.equippedDiscs['4']).toBe(
        ignore ? 'zzz_disc_2' : equipped
      )
      for (const manager of importedDatabase.dataManagers) manager.clear()
      expect(parsed).toEqual(JSON.parse(file))
      expect(active.exportZOOD()).toEqual(before)
      expect(active.storage.entries).toEqual(storageBefore)
    }
  })

  it('keeps equipped copies and saved builds through a collision, a later upgrade, confirmation and re-import', async () => {
    const storage = createTestSandboxStorage()
    const active = new ZzzDatabase(1, storage)
    const anby = active.discs.new({ ...disc, location: 'Anby' })
    const other: IDisc = { ...disc, setKey: 'SwingJazz' }
    const nicole = active.discs.new({ ...other, location: 'Nicole' })
    const listId = active.generatedBuildList.new({
      builds: [savedBuild(anby), savedBuild(nicole)],
      buildDate: 1,
    })
    const optConfigId = active.optConfigs.new({ generatedBuildListId: listId })
    active.teams.set('Anby', {
      teammates: [{ characterKey: 'Anby', optConfigId }],
    })

    // The file assigns Anby's old ID to Nicole's copy. Equipment is omitted.
    const incoming = {
      format: 'ZOD',
      dbVersion: currentDBVersion,
      source: zzzSource,
      version: 1 as const,
      discs: [{ ...other, id: anby }, upgraded],
    }
    const { importedDatabase, importResult } = previewZOOD(
      active,
      incoming,
      false,
      false
    )
    expect(importResult.discs.unchanged).toHaveLength(1)
    expect(importResult.discs.upgraded).toHaveLength(1)
    expect(importResult.discs.new).toHaveLength(0)
    expect(importResult.discs.remove).toHaveLength(0)
    expect(importResult.discIds.get(anby)).toBe(nicole)
    function checkCopies(db: ZzzDatabase) {
      expect(db.discs.keys).toEqual([anby, nicole])
      expect(db.discs.get(nicole)).toMatchObject({
        ...other,
        location: 'Nicole',
      })
      expect(db.discs.get(anby)).toMatchObject({
        ...upgraded,
        location: 'Anby',
      })
      expect(db.chars.get('Anby')?.equippedDiscs['4']).toBe(anby)
      expect(db.chars.get('Nicole')?.equippedDiscs['4']).toBe(nicole)
      expect(db.teams.get('Anby')?.teammates[0].optConfigId).toBe(optConfigId)
      expect(db.optConfigs.get(optConfigId)?.generatedBuildListId).toBe(listId)
      const list = db.generatedBuildList.get(listId)
      expect(list?.buildDate).toBe(1)
      expect(list?.builds).toEqual([savedBuild(anby), savedBuild(nicole)])
    }
    checkCopies(importedDatabase)
    const expected = content(importedDatabase)
    await replaceWith(active, importedDatabase)
    const reloaded = new ZzzDatabase(1, storage)
    checkCopies(reloaded)
    expect(content(reloaded)).toEqual(expected)
    const repeated = previewZOOD(reloaded, incoming, false, false)
    expect(repeated.importResult.discs.unchanged).toHaveLength(2)
    checkCopies(repeated.importedDatabase)
    expect(content(repeated.importedDatabase)).toEqual(expected)
  })

  it('matches identical discs before shorter scanner prefixes, under every option', () => {
    const active = new ZzzDatabase(1, new SandboxStorage())
    const partial = { ...upgraded, substats: disc.substats }
    const short = active.discs.new(partial)
    const full = active.discs.new(upgraded)
    const scan = prepareZOODPreview(active, {
      ...testDatabaseJson,
      teams: [],
      discs: [partial, upgraded],
    })
    const first = scan(false, false)
    expect(first.importResult.discs.unchanged).toHaveLength(2)
    expect(first.importedDatabase.discs.keys).toEqual([short, full])
    expect(first.importedDatabase.discs.values).toMatchObject([
      partial,
      upgraded,
    ])
    active.discs.set(full, { location: 'Nicole' })
    const second = scan(true, false)
    expect(second.importResult.discs.unchanged).toHaveLength(2)
    expect(second.importedDatabase.discs.keys).toEqual([short, full])
    expect(second.importedDatabase.discs.get(full)?.location).toBe('Nicole')
  })

  it('matches shorter scanner prefixes in copy order and refreshes candidates between options', () => {
    const active = new ZzzDatabase(1, new SandboxStorage())
    const partial = { ...upgraded, substats: disc.substats, id: 'partial' }
    const older = active.discs.new(upgraded)
    const newer = active.discs.new(upgraded)
    // With an owner in the file, the newest free copy goes first.
    const worn = { ...disc, setKey: 'SwingJazz', location: 'Anby' } as const
    const scan = prepareZOODPreview(active, {
      ...testDatabaseJson,
      teams: [],
      discs: [partial, worn],
    })
    const matched = (keep: boolean) => {
      const { importedDatabase, importResult } = scan(keep, false)
      expect(importResult.discs.unchanged).toHaveLength(1)
      const id = importResult.discIds.get('partial')
      // Shorter scanner rows keep the stored disc's substats (#839).
      expect(importedDatabase.discs.get(id)?.substats).toEqual(
        upgraded.substats
      )
      return id
    }
    expect(matched(false)).toBe(newer)
    active.discs.set(newer, { location: 'Nicole' })
    expect(matched(true)).toBe(older)
    active.discs.set(newer, { location: '' })
    expect(matched(false)).toBe(newer)
  })

  it('counts invalid scanner rows without consuming a copy, then uses each identical copy once', () => {
    const active = new ZzzDatabase(1, createTestSandboxStorage())
    const first = active.discs.new(disc)
    const second = active.discs.new(disc)
    const file = JSON.stringify({
      format: 'ZOOD',
      source: 'Scanner',
      version: 1,
      discs: [null, { ...disc, lock: true }, disc, disc],
    })
    const { importResult, importedDatabase } = previewZOOD(
      active,
      JSON.parse(file),
      false,
      false
    )
    expect(importResult.discs.invalid).toEqual([null])
    expect(importResult.discs.unchanged).toHaveLength(2)
    expect(importResult.discs.new).toHaveLength(1)
    // Both unlocked rows are the stored copies, so the locked one is new.
    expect(importedDatabase.discs.keys).toEqual([first, second, 'zzz_disc_2'])
    expect(importedDatabase.discs.get('zzz_disc_2')?.lock).toBe(true)
    expect(importedDatabase.discs.get(second)?.lock).toBe(false)
    expect(importedDatabase.discs.get(first)?.lock).toBe(false)
  })

  it('keeps already matched copies out of later comparisons when the file repeats an ID', () => {
    const active = new ZzzDatabase(1, createTestSandboxStorage())
    const id = active.discs.new({ ...disc, location: 'Nicole' })
    const listId = active.generatedBuildList.new({
      builds: [savedBuild(id)],
      buildDate: 1,
    })
    const incoming = {
      ...testDatabaseJson,
      discs: [
        { ...disc, id },
        { ...disc, id, setKey: 'SwingJazz' as const },
        disc,
      ],
    }
    const { importedDatabase, importResult } = previewZOOD(
      active,
      incoming,
      false,
      false
    )
    expect(importResult.discs.unchanged).toHaveLength(1)
    expect(importResult.discs.new).toHaveLength(2)
    expect(importResult.discIds.get(id)).toBe(id)
    expect(importedDatabase.discs.keys).toEqual([
      id,
      'zzz_disc_1',
      'zzz_disc_2',
    ])
    expect(importedDatabase.discs.get(id)?.setKey).toBe(disc.setKey)
    expect(importedDatabase.discs.get('zzz_disc_1')?.setKey).toBe('SwingJazz')
    expect(importedDatabase.chars.get('Nicole')?.equippedDiscs['4']).toBe(id)
    expect(importedDatabase.generatedBuildList.get(listId)?.builds).toEqual([
      savedBuild(id),
    ])
    const repeated = previewZOOD(importedDatabase, incoming, false, false)
    expect(content(repeated.importedDatabase)).toEqual(
      content(importedDatabase)
    )
  })

  it('reserves a native ID for a later row before generating IDs', () => {
    const db = new ZzzDatabase(1, createTestSandboxStorage())
    const id = 'zzz_disc_0'
    const incoming = upload({
      discs: [disc, { ...disc, id, setKey: 'SwingJazz' }],
    })
    importZOOD(db, incoming, false, false)
    expect(db.discs.keys).toEqual(['zzz_disc_1', id])
    expect(db.discs.get(id)?.setKey).toBe('SwingJazz')
  })

  it('clears saved gear before reusing a removed disc ID for a different disc', () => {
    const db = new ZzzDatabase(1, createTestSandboxStorage())
    const id = db.discs.new({ ...disc, location: 'Nicole' })
    const list = db.generatedBuildList.new({
      builds: [savedBuild(id)],
      buildDate: 1,
    })
    importZOOD(
      db,
      upload({ discs: [{ ...disc, id, setKey: 'SwingJazz' }] }),
      false,
      false
    )
    expect(db.discs.keys).toEqual([id])
    expect(db.discs.get(id)?.setKey).toBe('SwingJazz')
    expect(db.chars.get('Nicole')?.equippedDiscs['4']).toBe('')
    expect(
      db.generatedBuildList.get(list)!.builds[0].discIds['4']
    ).toBeUndefined()
  })

  it('leaves the old slot empty when a matched disc moves to an occupied slot', () => {
    const db = new ZzzDatabase(1, createTestSandboxStorage())
    const id = db.discs.new({ ...disc, location: 'Anby' })
    const displaced = db.discs.new({
      ...disc,
      setKey: 'SwingJazz',
      location: 'Nicole',
    })
    importZOOD(
      db,
      upload({ discs: [{ ...disc, id, location: 'Nicole' }] }),
      true,
      false
    )
    expect(db.chars.get('Anby')?.equippedDiscs['4']).toBe('')
    expect(db.chars.get('Nicole')?.equippedDiscs['4']).toBe(id)
    expect(db.discs.get(displaced)?.location).toBe('')
    expect(db.discs.keys).toEqual([id, displaced])
  })

  it('prefers an exact ID, then an upgrade at the equipped location, over another duplicate', () => {
    const active = new ZzzDatabase(1, createTestSandboxStorage())
    const duplicate = active.discs.new({ ...upgraded, location: 'Anby' })
    const lower = active.discs.new(disc)
    const equipped = active.discs.new({ ...disc, location: 'Nicole' })
    const listId = active.generatedBuildList.new({
      builds: [savedBuild(duplicate)],
      buildDate: 1,
    })
    for (const [id, expected] of [
      [duplicate, duplicate],
      [lower, lower],
      [undefined, equipped],
    ]) {
      const incoming = {
        ...testDatabaseJson,
        discs: [{ ...upgraded, location: 'Nicole' as const, id }],
      }
      const { importResult, importedDatabase } = previewZOOD(
        active,
        incoming,
        false,
        false
      )
      expect(importResult.discs.unchanged).toHaveLength(
        id === duplicate ? 1 : 0
      )
      expect(importResult.discs.upgraded).toHaveLength(id === duplicate ? 0 : 1)
      expect(importedDatabase.discs.keys).toEqual([expected])
      expect(importedDatabase.chars.get('Nicole')?.equippedDiscs['4']).toBe(
        expected
      )
      expect(importedDatabase.chars.get('Anby')?.equippedDiscs['4']).toBe('')
      expect(
        importedDatabase.generatedBuildList.get(listId)?.builds[0].discIds['4']
      ).toBe(id === duplicate ? duplicate : undefined)
    }
  })
})

describe('Database import/export round trip', () => {
  it('keeps saved choices until catalog validation repairs teams and build targets', () => {
    const storage = createTestSandboxStorage()
    const ref = { sheet: 'Claret', name: 'standardDmgInst', dim: 'standardDmg' }
    const stunned = {
      sheet: 'enemy',
      src: 'Claret',
      dst: null,
      condKey: 'isStunned',
      condValue: 2,
    }
    storage.set('zzz_team_Claret', {
      teammates: [{ characterKey: 'Claret' }],
      frames: [
        { ref, conditionals: [stunned, { ...stunned, src: 'unknown' }] },
      ],
    })
    storage.set('zzz_generatedBuildList_run', {
      builds: [],
      buildDate: 1,
      target: ref,
      targetLabel: 'Saved',
    })
    const database = new ZzzDatabase(1, storage)
    const frame = () => database.teams.get('Claret')!.frames[0]
    expect(frame()).toMatchObject({ ref, conditionals: [stunned] })
    database.enableFormulaValidation(validation)
    const sharp = { sheet: 'Claret', name: 'sharpDmgInst', dim: 'sharpDmg' }
    expect(frame()).toMatchObject({
      ref: sharp,
      conditionals: [{ ...stunned, condValue: 1 }],
    })
    expect(
      database.generatedBuildList.get('zzz_generatedBuildList_run')
    ).toMatchObject({
      target: sharp,
      targetLabel: 'Saved',
    })
    const reloaded = new ZzzDatabase(1, storage)
    expect(reloaded.teams.get('Claret')?.frames[0]).toEqual(frame())
    expect(
      reloaded.generatedBuildList.get('zzz_generatedBuildList_run')?.target
    ).toEqual(sharp)
  })

  it('reloads migrated targets and sanitized conditionals after export and re-import', () => {
    const database = new ZzzDatabase(1, createTestDBStorage('zzz'))
    const team = testDatabaseJson.teams[0]
    const member = { src: 'Anby', dst: null }
    const astral = { ...member, sheet: 'AstralVoice', condKey: 'astral' }
    const stunned = { ...member, sheet: 'enemy', condKey: 'isStunned' }
    const hit = { sheet: 'Anby', name: 'BasicAttackTurboVolt_0' }
    const generic = {
      sheet: 'Anby',
      name: 'standardDmgInst',
      damageType1: 'basic',
    }
    const genericRef = { ...generic, dim: 'standardDmg' }
    const statRef = { sheet: 'stat', name: 'atk', dim: 'final' }
    importZOOD(
      database,
      {
        ...structuredClone(testDatabaseJson),
        dbVersion: 3,
        teams: [
          {
            ...team,
            frames: [
              {
                tag: { ...hit, q: 'standardDmg', damageType1: 'ult' },
                conditionals: [
                  { ...astral, condValue: 9 },
                  { ...astral, condValue: 1 },
                  { ...stunned, condValue: 2 },
                  { ...stunned, dst: 'Unknown', condValue: 1 },
                  { ...stunned, condKey: 'missing', condValue: 1 },
                  { ...astral, sheet: 'Unknown', condValue: 1 },
                  { ...astral, dst: 'Anby', condValue: 0 },
                ],
              },
              { tag: { ...hit, q: 'sheerDmg' } },
              { tag: { q: 'atk', qt: 'final' } },
              { tag: { ...generic, q: 'standardDmg' } },
            ],
          },
        ],
      },
      false,
      false
    )

    const migrated = database.teams.get('Anby')!.frames
    expect(migrated[2].ref).toEqual(statRef)
    expect(migrated[3].ref).toEqual(genericRef)
    expect(migrated[3]).not.toHaveProperty('tag')

    const storage = createTestSandboxStorage()
    const before = JSON.stringify(content(database))
    importZOOD(new ZzzDatabase(1, storage), database.exportZOOD(), false, false)
    const reloaded = new ZzzDatabase(1, storage)
    expect(JSON.stringify(content(reloaded))).toBe(before)
    reloaded.enableFormulaValidation(validation)
    const frames = reloaded.teams.get('Anby')?.frames
    expect(frames?.map(({ ref }) => ref)).toEqual([
      { ...hit, dim: 'standardDmg' },
      undefined,
      statRef,
      genericRef,
    ])
    expect(frames?.[0].conditionals).toEqual([
      { ...astral, condValue: 3 },
      { ...stunned, condValue: 1 },
    ])
  })
})
