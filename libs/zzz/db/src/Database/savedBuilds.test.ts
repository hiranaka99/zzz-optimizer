import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { IDisc } from '@genshin-optimizer/zzz/zood'
import type { DiscIds } from '../Interfaces'
import { applyBuildEquip, planBuildEquip, undoBuildEquip } from './buildEquip'
import { ZzzDatabase } from './Database'
import { initialWengine } from './DataManagers/WengineDataManager'
import { content, importFile, newDatabase } from './uploadTestUtils'

const disc: IDisc = {
  setKey: 'SwingJazz',
  rarity: 'S',
  level: 0,
  slotKey: '1',
  mainStatKey: 'hp',
  substats: [],
  location: '',
  lock: false,
  trash: false,
}

/** What the player gets back of an Agent's saved builds. */
const shown = (db: ZzzDatabase, agent: CharacterKey = 'Anby') =>
  db.generatedBuildList.savedBuilds(agent).map(({ name, gear }) => ({
    name,
    disc: db.discs.get(gear.discIds[1])?.setKey,
    wengine: db.wengines.get(gear.wengineId)?.key,
  }))
const reload = (db: ZzzDatabase) => new ZzzDatabase(1, db.storage)

function setup() {
  const db = newDatabase()
  const discId = db.discs.new(disc)
  const wengineId = db.wengines.new(initialWengine('SteamOven'))
  return { db, gear: { discIds: { 1: discId } as DiscIds, wengineId } }
}

describe('saved builds', () => {
  it('come back after a reload with their pieces, name, date and search', () => {
    const { db, gear } = setup()
    const target = { sheet: 'stat', name: 'atk', dim: 'final' } as const
    db.generatedBuildList.saveBuild({
      agent: 'Anby',
      name: '  Boss build ',
      gear,
      search: { target, targetLabel: 'ATK', buildDate: 5 },
    })
    db.generatedBuildList.saveBuild({ agent: 'Billy', name: 'Other', gear })
    for (const current of [db, reload(db)]) {
      expect(current.generatedBuildList.savedBuilds('Anby')).toEqual([
        {
          id: expect.any(String),
          agent: 'Anby',
          name: 'Boss build',
          savedDate: expect.any(Number),
          gear: expect.objectContaining(gear),
          search: { target, targetLabel: 'ATK', buildDate: 5 },
        },
      ])
      expect(shown(current, 'Billy')).toEqual([
        { name: 'Other', disc: 'SwingJazz', wengine: 'SteamOven' },
      ])
    }
  })

  it('can hold gear with empty slots, or nothing about a search', () => {
    const { db } = setup()
    db.generatedBuildList.saveBuild({
      agent: 'Anby',
      name: 'Empty',
      gear: { discIds: {} as DiscIds },
    })
    for (const current of [db, reload(db)]) {
      expect(shown(current)).toEqual([{ name: 'Empty' }])
      const [build] = current.generatedBuildList.savedBuilds('Anby')
      expect(build.search).toBeUndefined()
    }
  })

  it('can be renamed and deleted without changing others or the results', () => {
    const { db, gear } = setup()
    const lists = db.generatedBuildList
    for (const name of ['One', 'Two', 'Three'])
      lists.saveBuild({ agent: 'Anby', name, gear })
    const results = lists.new({
      buildDate: 1,
      builds: [{ value: 7, ...gear }],
    })
    const before = lists.get(results)
    const id = (name: string) =>
      lists.savedBuilds('Anby').find((build) => build.name === name)!.id
    lists.renameBuild(id('One'), 'First')
    lists.remove(id('Two'))
    // Only saved builds have a name.
    lists.renameBuild(results, 'Results')
    for (const current of [db, reload(db)]) {
      expect(
        shown(current)
          .map(({ name }) => name)
          .sort()
      ).toEqual(['First', 'Three'])
      expect(current.generatedBuildList.get(results)).toEqual(before)
    }
  })

  it('stay with an empty slot after their pieces are deleted', () => {
    const { db, gear } = setup()
    db.generatedBuildList.saveBuild({ agent: 'Anby', name: 'Mine', gear })
    db.discs.remove(gear.discIds[1]!)
    db.wengines.remove(gear.wengineId)
    // Other gear with the same ID doesn't fill the slot.
    db.discs.new(disc)
    for (const current of [db, reload(db)])
      expect(shown(current)).toEqual([{ name: 'Mine' }])
  })

  it('are as before if the browser storage is full', () => {
    const { db, gear } = setup()
    const lists = db.generatedBuildList
    lists.saveBuild({ agent: 'Anby', name: 'Mine', gear })
    const [{ id }] = lists.savedBuilds('Anby')
    vi.spyOn(db.storage, 'set').mockImplementation(() => {
      throw Error('full')
    })
    expect(() => lists.renameBuild(id, 'New')).toThrow('full')
    expect(() =>
      lists.saveBuild({ agent: 'Anby', name: 'Second', gear })
    ).toThrow('full')
    for (const current of [db, reload(db)])
      expect(shown(current)).toMatchObject([{ name: 'Mine' }])
  })

  it('are deleted with their Agent, but not those of others', () => {
    const { db, gear } = setup()
    for (const agent of ['Anby', 'Billy'] as const) {
      db.chars.getOrCreate(agent)
      for (const name of ['One', 'Two'])
        db.generatedBuildList.saveBuild({ agent, name, gear })
    }
    const results = db.generatedBuildList.new({ buildDate: 1, builds: [] })
    db.chars.remove('Anby')
    for (const current of [db, reload(db)]) {
      expect(shown(current)).toEqual([])
      expect(shown(current, 'Billy')).toHaveLength(2)
      expect(current.generatedBuildList.get(results)).toBeDefined()
      expect(current.generatedBuildList.size).toBe(3)
    }
  })

  it('are never overwritten by a search whose settings point to one', () => {
    const { db, gear } = setup()
    db.generatedBuildList.saveBuild({ agent: 'Anby', name: 'Mine', gear })
    const [{ id }] = db.generatedBuildList.savedBuilds('Anby')
    const config = db.optConfigs.new()
    db.storage.set(config, {
      ...db.storage.get(config),
      generatedBuildListId: id,
    })
    const loaded = reload(db)
    expect(loaded.optConfigs.get(config)?.generatedBuildListId).toBeUndefined()
    loaded.optConfigs.set(config, { generatedBuildListId: id })
    loaded.optConfigs.newOrSetGeneratedBuildList(config, {
      buildDate: 2,
      builds: [{ value: 7, ...gear }],
    })
    expect(shown(reload(loaded))).toMatchObject([{ name: 'Mine' }])
    expect(loaded.generatedBuildList.size).toBe(2)
  })

  it.each([{ agent: 'NewAgent' }, { agent: null }])(
    'never turn into search results in stored data with $agent as Agent',
    (wrong) => {
      const { db, gear } = setup()
      db.generatedBuildList.saveBuild({ agent: 'Anby', name: 'Mine', gear })
      const [{ id }] = db.generatedBuildList.savedBuilds('Anby')
      db.storage.set(id, { ...db.storage.get(id), ...wrong })
      expect(reload(db).generatedBuildList.size).toBe(0)
    }
  )
})

describe('saved builds in an upload', () => {
  const sets = ['SwingJazz', 'FangedMetal', 'PufferElectro'] as const
  const engines = ['SteamOven', 'TheVault', 'DemaraBatteryMarkII'] as const

  type Entry = { saved?: string; results?: CharacterKey; gear: number }
  /** Adds the gear and the entries in this order, which decides their IDs. */
  function slot(gear: number[], entries: Entry[]) {
    const db = newDatabase()
    const pieces = new Map(
      gear.map((n) => [
        n,
        {
          discIds: { 1: db.discs.new({ ...disc, setKey: sets[n] }) } as DiscIds,
          wengineId: db.wengines.new(initialWengine(engines[n])),
        },
      ])
    )
    for (const { saved, results, gear: n } of entries) {
      const gear = pieces.get(n)!
      if (saved)
        db.generatedBuildList.saveBuild({ agent: 'Anby', name: saved, gear })
      if (!results) continue
      const optConfigId = db.optConfigs.new({
        generatedBuildListId: db.generatedBuildList.new({
          buildDate: 1,
          builds: [{ value: n, ...gear }],
        }),
      })
      db.teams.set(results, {
        teammates: [{ characterKey: results, optConfigId }],
      })
    }
    return db
  }
  const file = (db: ZzzDatabase, more: object = {}) =>
    JSON.parse(JSON.stringify({ ...db.exportZOOD(), ...more }))

  const build = (name: string, n: number) => ({
    name,
    disc: sets[n],
    wengine: engines[n],
  })
  const byName = (db: ZzzDatabase) =>
    shown(db).sort((a, b) => (a.name < b.name ? -1 : 1))
  function searched(db: ZzzDatabase, agent: CharacterKey) {
    const config = db.optConfigs.get(
      db.teams.get(agent)?.teammates[0].optConfigId
    )
    const list = db.generatedBuildList.results(config?.generatedBuildListId)
    return list?.builds.map(({ value, discIds }) => ({
      value,
      disc: db.discs.get(discIds[1])?.setKey,
    }))
  }

  it('all come back from a backup in an empty slot', () => {
    const source = slot(
      [0, 1],
      [
        { saved: 'A', gear: 0 },
        { results: 'Billy', gear: 1 },
        { saved: 'B', gear: 1 },
        { saved: 'B', gear: 1 },
      ]
    )
    const db = newDatabase()
    importFile(db, file(source))
    expect(content(db)).toEqual(content(source))
    expect(byName(db)).toEqual([build('A', 0), build('B', 1), build('B', 1)])
  })

  describe.each([
    { keep: true, ignoreDups: false },
    { keep: false, ignoreDups: false },
    { keep: true, ignoreDups: true },
    { keep: false, ignoreDups: true },
  ])('(keep: $keep, ignoreDups: $ignoreDups)', (options) => {
    it.each(['Zenless Optimizer', 'Scanner'])(
      'join those of the slot if the IDs collide with those of a file from %s, and only once',
      (source) => {
        const db = slot(
          [0, 1],
          [
            { saved: 'Mine', gear: 0 },
            { results: 'Billy', gear: 1 },
            { saved: 'Also mine', gear: 1 },
          ]
        )
        const other = slot(
          [2, 1, 0],
          [
            { results: 'Ellen', gear: 2 },
            { saved: 'Theirs', gear: 2 },
            { results: 'Billy', gear: 0 },
            { saved: 'Also theirs', gear: 0 },
          ]
        )
        const upload = file(other, { source })
        importFile(db, upload, options)
        const all = [
          build('Also mine', 1),
          build('Also theirs', 0),
          build('Mine', 0),
          build('Theirs', 2),
        ]
        expect(byName(db)).toEqual(all)
        expect(searched(db, 'Ellen')).toEqual([{ value: 2, disc: sets[2] }])
        expect(searched(db, 'Billy')).toEqual([
          options.keep
            ? { value: 1, disc: sets[1] }
            : { value: 0, disc: sets[0] },
        ])
        const { size } = db.generatedBuildList
        const before = content(db).generatedBuildList
        importFile(db, upload, options)
        expect(byName(db)).toEqual(all)
        expect(db.generatedBuildList.size).toBe(size)
        // With duplicates allowed, only the results get the new copies.
        if (!options.ignoreDups)
          expect(content(db).generatedBuildList).toEqual(before)
      }
    )
  })

  it.each([true, false])(
    'are left out if the Agent is unknown, and never used by a search (keep: %s)',
    (keep) => {
      const other = slot(
        [0],
        [
          { saved: 'Unknown', gear: 0 },
          { saved: 'Known', gear: 0 },
          { results: 'Billy', gear: 0 },
        ]
      )
      const upload = file(other)
      upload.generatedBuildList[0].agent = 'NewAgent'
      const known = upload.generatedBuildList[1].id
      upload.optConfigs[0].generatedBuildListId = known
      const db = slot([1], [{ results: 'Ellen', gear: 1 }])
      importFile(db, upload, { keep })
      expect(byName(db)).toEqual([build('Known', 0)])
      expect(searched(db, 'Billy')).toBeUndefined()
      expect(db.generatedBuildList.size).toBe(2)
      const empty = newDatabase()
      importFile(empty, upload, { keep })
      // The results that no settings use are part of a complete backup.
      expect(empty.generatedBuildList.size).toBe(2)
      expect(byName(empty)).toEqual([build('Known', 0)])
    }
  )

  it('stay in the slot with a full inventory that lacks one of their pieces', () => {
    const db = slot(
      [0, 1],
      [
        { saved: 'Kept', gear: 0 },
        { saved: 'Lost', gear: 1 },
      ]
    )
    importFile(db, file(slot([0], [])))
    expect(byName(db)).toEqual([build('Kept', 0), { name: 'Lost' }])
  })
})

describe('equipping a saved build', () => {
  /** Anby wears other gear, and Billy wears the disc of the saved build. */
  function setupWorn() {
    const { db, gear } = setup()
    for (const agent of ['Anby', 'Billy'] as const) db.chars.getOrCreate(agent)
    db.discs.set(gear.discIds[1]!, { location: 'Billy' })
    const worn = {
      disc1: db.discs.new({ ...disc, level: 3, location: 'Anby' }),
      disc2: db.discs.new({ ...disc, slotKey: '2', location: 'Anby' }),
      wengine: db.wengines.new({
        ...initialWengine('DemaraBatteryMarkII'),
        location: 'Anby',
      }),
    }
    const plan = (ids: { discIds: DiscIds; wengineId?: string }) => {
      db.generatedBuildList.saveBuild({ agent: 'Anby', name: 'A', gear: ids })
      const [saved] = db.generatedBuildList.savedBuilds('Anby')
      return planBuildEquip(db, 'Anby', saved.gear, true)
    }
    return { db, gear, worn, plan }
  }
  const wears = (db: ZzzDatabase, agent: CharacterKey = 'Anby') => {
    const { equippedDiscs, equippedWengine } = db.chars.get(agent)!
    return [equippedDiscs[1], equippedDiscs[2], equippedWengine]
  }

  it('moves the pieces it has, keeps the gear in its empty slots, and can be undone', () => {
    const { db, gear, worn, plan } = setupWorn()
    const planned = plan({ discIds: gear.discIds })!
    expect(planned.kept).toEqual(['2', '3', '4', '5', '6', 'wengine'])
    const change = applyBuildEquip(db, planned)
    if (typeof change === 'string') throw Error(change)
    for (const current of [db, reload(db)]) {
      expect(wears(current)).toEqual([
        gear.discIds[1],
        worn.disc2,
        worn.wengine,
      ])
      expect(wears(current, 'Billy')).toEqual([worn.disc1, '', ''])
    }
    expect(undoBuildEquip(db, change)).toBeUndefined()
    for (const current of [db, reload(db)]) {
      expect(wears(current)).toEqual([worn.disc1, worn.disc2, worn.wengine])
      expect(wears(current, 'Billy')).toEqual([gear.discIds[1], '', ''])
    }
  })

  it('has nothing to move only while the Agent wears all pieces it has', () => {
    const { db, worn, plan } = setupWorn()
    const gear = { discIds: { 2: worn.disc2 } as DiscIds }
    expect(plan(gear)?.slots).toEqual([])
    db.discs.set(worn.disc2, { location: '' })
    expect(plan(gear)?.slots).toHaveLength(1)
  })

  it('is not possible without any pieces', () => {
    expect(setupWorn().plan({ discIds: {} as DiscIds })).toBeUndefined()
  })

  it.each(['deleted', 'levelled'])(
    'moves nothing if a piece was %s after the review',
    (change) => {
      const { db, gear, worn, plan } = setupWorn()
      const planned = plan(gear)!
      const id = gear.discIds[1]!
      if (change === 'levelled') db.discs.set(id, { level: 9 })
      else db.discs.remove(id)
      expect(applyBuildEquip(db, planned)).toBe('conflict')
      expect(wears(db)).toEqual([worn.disc1, worn.disc2, worn.wengine])
    }
  )

  it('leaves search results with a missing piece as they are', () => {
    const { db, gear } = setupWorn()
    expect(planBuildEquip(db, 'Anby', { value: 1, ...gear })).toBeUndefined()
  })
})
