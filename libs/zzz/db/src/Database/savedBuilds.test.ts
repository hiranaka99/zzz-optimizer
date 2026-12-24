import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { IDisc } from '@genshin-optimizer/zzz/zood'
import type { DiscIds } from '../Interfaces'
import { ZzzDatabase } from './Database'
import { initialWengine } from './DataManagers/WengineDataManager'
import { newDatabase } from './uploadTestUtils'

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
