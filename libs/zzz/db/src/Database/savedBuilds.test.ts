import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { IDisc } from '@genshin-optimizer/zzz/schema'
import type { DiscIds } from '../Interfaces'
import { applyBuildEquip, planBuildEquip, undoBuildEquip } from './buildEquip'
import { ZzzDatabase } from './Database'
import { initialWengine } from './DataManagers/WengineDataManager'
import { content, file, importFile, newDatabase } from './uploadTestUtils'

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

  it('know every hit that their search was for', () => {
    const { db, gear } = setup()
    const hit = (name: string) =>
      ({ sheet: 'Anby', name, dim: 'standardDmg' }) as const
    const search = {
      target: hit('BasicAttackTurboVolt_0'),
      targetLabel: 'Two hits',
      targetName: 'Stun window',
      buildDate: 5,
      hits: [
        { ref: hit('BasicAttackTurboVolt_0'), count: 12 },
        { ref: hit('ChainAttackElectroEngine_0'), count: 1.5 },
      ],
    }
    db.generatedBuildList.saveBuild({ agent: 'Anby', name: '', gear, search })
    const other = newDatabase()
    importFile(other, content(db))
    for (const current of [db, reload(db), other])
      expect(current.generatedBuildList.savedBuilds('Anby')[0].search).toEqual(
        search
      )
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

  afterEach(() => {
    vi.useRealTimers()
  })
  // Each build is saved at another time, as a player would.
  let now = 0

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
      if (saved) {
        vi.setSystemTime((now += 1000))
        db.generatedBuildList.saveBuild({ agent: 'Anby', name: saved, gear })
      }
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

  describe('that are Before copies', () => {
    /** The dates of its copies, each with other gear, and of its named builds. */
    function slotWith(copies: number[], named: number[] = []) {
      const [row] = file(
        slot([0], [{ saved: 'Named', gear: 0 }])
      ).generatedBuildList
      const discs = copies.map((date) => ({
        ...disc,
        level: date % 16,
        id: `zzz_disc_${date}`,
      }))
      const rows = [
        ...copies.map((savedDate) => ({
          savedDate,
          name: '',
          automatic: true,
          builds: [{ discIds: { 1: `zzz_disc_${savedDate}` } }],
        })),
        ...named.map((savedDate) => ({ savedDate })),
      ].map((entry, i) => ({
        ...row,
        id: `zzz_generatedBuildList_${i}`,
        ...entry,
      }))
      const source = file(slot([0], []))
      const db = newDatabase()
      importFile(db, {
        ...source,
        discs: [...source.discs, ...discs],
        generatedBuildList: rows,
      })
      return db
    }
    const dates = (db: ZzzDatabase, automatic: true | undefined) =>
      db.generatedBuildList
        .savedBuilds('Anby')
        .filter((build) => build.automatic === automatic)
        .map(({ savedDate }) => savedDate)

    it('stay copies in a backup', () => {
      const source = slotWith([3, 1, 2], [4])
      const db = newDatabase()
      importFile(db, file(source))
      expect(content(db)).toEqual(content(source))
      expect(dates(db, true)).toEqual([3, 2, 1])
      expect(dates(db, undefined)).toEqual([4])
    })

    it.each([
      { keep: true, ignoreDups: false },
      { keep: false, ignoreDups: true },
    ])(
      'keep only the last five with those of the slot, and never fewer named builds (%o)',
      (options) => {
        const db = slotWith([10, 20, 30, 40], [1, 2, 3])
        const upload = file(slotWith([15, 25, 35, 45, 5], [4, 5, 6]))
        const other = { ...upload.generatedBuildList[0], agent: 'Billy' }
        upload.generatedBuildList.push({
          ...other,
          id: 'zzz_generatedBuildList_9',
        })
        for (let i = 0; i < 2; i++) {
          importFile(db, upload, options)
          expect(dates(db, true)).toEqual([45, 40, 35, 30, 25])
          expect(dates(db, undefined)).toEqual([6, 5, 4, 3, 2, 1])
          expect(db.generatedBuildList.savedBuilds('Billy')).toHaveLength(1)
          expect(db.generatedBuildList.size).toBe(12)
        }
      }
    )
  })

  describe('that the slot already had', () => {
    const lists = (db: ZzzDatabase) => db.generatedBuildList
    const only = (db: ZzzDatabase) => lists(db).savedBuilds('Anby')[0]
    /** The file of a slot with one build, a named one or a Before copy. */
    function uploaded(automatic: boolean) {
      const upload = file(slot([0], [{ saved: 'File', gear: 0 }]))
      if (automatic)
        Object.assign(upload.generatedBuildList[0], {
          automatic: true,
          name: '',
        })
      return upload
    }
    const both = [{ ignoreDups: false }, { ignoreDups: true }]

    it.each(both)(
      'keep the name that the player gave them since (%o)',
      (options) => {
        for (const automatic of [false, true]) {
          const upload = uploaded(automatic)
          const db = newDatabase()
          importFile(db, upload)
          lists(db).renameBuild(only(db).id, 'Mine')
          importFile(db, upload, options)
          expect(shown(db)).toEqual([build('Mine', 0)])
        }
      }
    )

    it('come back if their pieces changed since', () => {
      const db = newDatabase()
      const upload = uploaded(false)
      importFile(db, upload)
      db.discs.set(only(db).gear.discIds[1]!, { level: 3 })
      importFile(db, upload, { keep: true })
      expect(byName(db)).toEqual([build('File', 0), build('File', 0)])
    })

    it('bring a name back even if the slot has a Before copy of the gear', () => {
      const db = newDatabase()
      const upload = uploaded(false)
      const [row] = upload.generatedBuildList
      importFile(db, {
        ...upload,
        generatedBuildList: [{ ...row, automatic: true, name: '' }],
      })
      for (let i = 0; i < 2; i++) {
        importFile(db, upload)
        expect(byName(db)).toEqual([build('', 0), build('File', 0)])
      }
    })

    it('add no Before copy of gear that the slot saved at another time', () => {
      const db = newDatabase()
      const upload = uploaded(true)
      importFile(db, upload)
      upload.generatedBuildList[0].savedDate += 1000
      importFile(db, upload)
      expect(shown(db)).toEqual([build('', 0)])
      // Only a build of the same Agent has it.
      upload.generatedBuildList[0].agent = 'Billy'
      importFile(db, upload)
      expect(shown(db, 'Billy')).toEqual([build('', 0)])
    })
  })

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
      return planBuildEquip(db, 'Anby', saved.gear, { allowEmptySlots: true })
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
    expect(planBuildEquip(db, 'Anby', gear)).toBeUndefined()
  })
})

describe('the Before copy of the gear that an equip replaces', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  /** Anby wears disc 0, or nothing. The others are in the inventory. */
  function setupDiscs(count: number, wearing = true) {
    vi.useFakeTimers({ toFake: ['Date'], now: 1000 })
    const db = newDatabase()
    for (const agent of ['Anby', 'Billy'] as const) db.chars.getOrCreate(agent)
    const discs = Array.from({ length: count }, (_, level) =>
      db.discs.new({ ...disc, level })
    )
    if (wearing) db.discs.set(discs[0], { location: 'Anby' })
    return { db, discs }
  }
  const gearOf = (id: string) => ({ discIds: { 1: id } as DiscIds })
  /** Each equip is a second after the one before. */
  function equip(db: ZzzDatabase, id: string, agent: CharacterKey = 'Anby') {
    vi.advanceTimersByTime(1000)
    const plan = planBuildEquip(db, agent, gearOf(id), {
      allowEmptySlots: true,
    })
    return applyBuildEquip(db, plan!)
  }
  const list = (db: ZzzDatabase, agent: CharacterKey = 'Anby') =>
    db.generatedBuildList
      .savedBuilds(agent)
      .map(({ name, automatic, gear, savedDate }) => [
        automatic ? 'copy' : name,
        gear.discIds[1],
        savedDate,
      ])
  const worn = (db: ZzzDatabase) => db.chars.get('Anby')!.equippedDiscs[1]
  /** The last equip replaces disc 4, for which there is no copy yet. */
  function setupFull() {
    const { db, discs } = setupDiscs(8)
    for (const id of discs.slice(1, 6)) equip(db, id)
    return { db, discs }
  }

  it('has all pieces, the date and no search, and is there after a reload', () => {
    const { db, discs } = setupDiscs(2)
    const disc2 = db.discs.new({ ...disc, slotKey: '2', location: 'Anby' })
    const wengineId = db.wengines.new({
      ...initialWengine('SteamOven'),
      location: 'Anby',
    })
    db.discs.set(discs[1], { location: 'Billy' })
    equip(db, discs[1])
    for (const current of [db, reload(db)]) {
      expect(current.generatedBuildList.savedBuilds('Anby')).toEqual([
        {
          id: expect.any(String),
          agent: 'Anby',
          name: '',
          automatic: true,
          savedDate: 2000,
          gear: expect.objectContaining({
            discIds: expect.objectContaining({ 1: discs[0], 2: disc2 }),
            wengineId,
          }),
        },
      ])
      // Billy's gear changed as well, but nobody equipped a build on them.
      expect(list(current, 'Billy')).toEqual([])
    }
  })

  it('brings the gear back, and saves what it replaces only once', () => {
    const { db, discs } = setupDiscs(2)
    equip(db, discs[1])
    equip(db, discs[0])
    expect(worn(db)).toBe(discs[0])
    const both = [
      ['copy', discs[1], 3000],
      ['copy', discs[0], 2000],
    ]
    expect(list(db)).toEqual(both)
    // Each equip after that renews the date of the copy that it would make.
    equip(db, discs[1])
    expect(list(db)).toEqual([
      ['copy', discs[0], 4000],
      ['copy', discs[1], 3000],
    ])
    equip(db, discs[0])
    expect(list(reload(db))).toEqual([
      ['copy', discs[1], 5000],
      ['copy', discs[0], 4000],
    ])
  })

  it('is not the first to go if the gear was saved long ago', () => {
    const { db, discs } = setupFull()
    const oldest = db.generatedBuildList.savedBuilds('Anby').at(-1)!
    equip(db, discs[0])
    equip(db, discs[6])
    equip(db, discs[7])
    for (const current of [db, reload(db)]) {
      expect(list(current)).toEqual([
        ['copy', discs[6], 9000],
        ['copy', discs[0], 8000],
        ['copy', discs[5], 7000],
        ['copy', discs[4], 6000],
        ['copy', discs[3], 5000],
      ])
      // A comparison with it goes on.
      expect(current.generatedBuildList.savedBuilds('Anby')[1].id).toBe(
        oldest.id
      )
    }
  })

  it('is not made for saved gear, but is if only another Agent saved it', () => {
    const { db, discs } = setupDiscs(3)
    const save = (agent: CharacterKey) =>
      db.generatedBuildList.saveBuild({
        agent,
        name: 'A',
        gear: gearOf(discs[0]),
      })
    save('Anby')
    equip(db, discs[1])
    expect(list(db)).toEqual([['A', discs[0], 1000]])
    db.generatedBuildList.remove(
      db.generatedBuildList.savedBuilds('Anby')[0].id
    )
    db.discs.set(discs[0], { location: 'Anby' })
    save('Billy')
    equip(db, discs[2])
    expect(list(db)).toEqual([['copy', discs[0], 3000]])
  })

  it('is not made if the Agent wears nothing, or by moving single pieces', () => {
    const { db, discs } = setupDiscs(3, false)
    equip(db, discs[0])
    db.discs.set(discs[1], { location: 'Anby' })
    db.discs.set(discs[1], { location: '' })
    expect(list(db)).toEqual([])
  })

  it('replaces the oldest of five, but no named build or copy of others', () => {
    const { db, discs } = setupDiscs(8)
    const other = db.discs.new({ ...disc, level: 9, location: 'Billy' })
    equip(db, db.discs.new({ ...disc, level: 10 }), 'Billy')
    db.generatedBuildList.saveBuild({
      agent: 'Anby',
      name: 'Named',
      gear: gearOf(discs[7]),
    })
    for (const id of discs.slice(1, 6)) equip(db, id)
    expect(list(db)).toHaveLength(6)
    equip(db, discs[6])
    for (const current of [db, reload(db)]) {
      expect(list(current)).toEqual([
        ['copy', discs[5], 8000],
        ['copy', discs[4], 7000],
        ['copy', discs[3], 6000],
        ['copy', discs[2], 5000],
        ['copy', discs[1], 4000],
        ['Named', discs[7], 2000],
      ])
      expect(list(current, 'Billy')).toEqual([['copy', other, 2000]])
    }
  })

  it('stays when it is the oldest and the one to equip, so that Undo loses nothing', () => {
    const { db, discs } = setupFull()
    const change = equip(db, discs[0])
    const discsLeft = [5, 4, 3, 2, 0].map((n) => discs[n])
    expect(list(db).map(([, id]) => id)).toEqual(discsLeft)
    if (typeof change === 'string') throw Error(change)
    expect(undoBuildEquip(db, change)).toBeUndefined()
    expect(worn(db)).toBe(discs[5])
    expect(list(reload(db)).map(([, id]) => id)).toEqual(discsLeft)
  })

  it('is made by the equip only: Undo makes none, and the next equip reuses it', () => {
    const { db, discs } = setupDiscs(3)
    const change = equip(db, discs[1])
    if (typeof change === 'string') throw Error(change)
    expect(undoBuildEquip(db, change)).toBeUndefined()
    expect(list(db)).toEqual([['copy', discs[0], 2000]])
    equip(db, discs[2])
    expect(list(reload(db))).toEqual([['copy', discs[0], 3000]])
  })

  it.each(['Old gear', ''])(
    'is a named build for good once the player names it "%s"',
    (name) => {
      const { db, discs } = setupFull()
      const lists = db.generatedBuildList
      lists.renameBuild(lists.savedBuilds('Anby').at(-1)!.id, name)
      const loaded = reload(db)
      for (const id of discs.slice(6)) equip(loaded, id)
      expect(list(reload(loaded))).toEqual([
        ['copy', discs[6], 8000],
        ['copy', discs[5], 7000],
        ['copy', discs[4], 6000],
        ['copy', discs[3], 5000],
        ['copy', discs[2], 4000],
        [name, discs[0], 2000],
      ])
    }
  )

  it('restores the other gear when one equipment rollback write fails', () => {
    const { db, discs } = setupDiscs(2)
    const [wornId, incomingId] = discs
    const before = db.storage.getString(wornId)
    const incoming = db.storage.getString(incomingId)
    const write = db.storage.setString.bind(db.storage)
    vi.spyOn(db.storage, 'setString').mockImplementation((key, value) => {
      if (key === incomingId && value === incoming)
        throw Error('restore failed')
      write(key, value)
    })
    vi.spyOn(db.storage, 'set').mockImplementationOnce(() => {
      throw Error('metadata write failed')
    })

    expect(equip(db, incomingId)).toBe('restore-failed')
    expect(db.storage.getString(wornId)).toBe(before)
    expect(db.storage.getString(incomingId)).not.toBe(incoming)
    expect(worn(db)).toBe(wornId)
    expect(list(db)).toEqual([])
  })

  describe('and the equip change nothing', () => {
    function expectUnchanged(
      db: ZzzDatabase,
      id: string,
      result: 'failed' | 'conflict'
    ) {
      const before = { content: content(db), storage: { ...entries(db) } }
      expect(equip(db, id)).toBe(result)
      vi.restoreAllMocks()
      expect(content(db)).toEqual(before.content)
      expect(entries(db)).toEqual(before.storage)
    }
    const entries = (db: ZzzDatabase) => Object.fromEntries(db.storage.entries)

    /** The next equip replaces gear that has a copy, so it renews that one. */
    function setupRenewal() {
      const { db, discs } = setupFull()
      equip(db, discs[0])
      return { db, discs }
    }

    it.each(
      [setupFull, setupRenewal].flatMap((setup) =>
        [1, 2, 3, 4].map((failing) => ({ setup, failing }))
      )
    )('if write $failing does not fit ($setup.name)', ({ setup, failing }) => {
      const { db, discs } = setup()
      let writes = 0
      for (const method of ['set', 'setString'] as const) {
        const write = db.storage[method].bind(db.storage)
        vi.spyOn(db.storage, method).mockImplementation(
          (key: string, value: string) => {
            if (++writes === failing) throw Error('full')
            write(key, value)
          }
        )
      }
      expectUnchanged(db, discs[6], 'failed')
      expect(writes).toBeGreaterThanOrEqual(failing)
    })

    it('if another tab named the copy that would go', () => {
      const { db, discs } = setupFull()
      const other = reload(db)
      const { id } = other.generatedBuildList.savedBuilds('Anby').at(-1)!
      other.generatedBuildList.renameBuild(id, 'Keep')
      expectUnchanged(db, discs[6], 'conflict')
      expect(list(reload(db)).at(-1)).toEqual(['Keep', discs[0], 2000])
    })

    it.each(['named', 'deleted'])(
      'if another tab %s the copy that would be renewed',
      (change) => {
        const { db, discs } = setupRenewal()
        const lists = reload(db).generatedBuildList
        const { id } = lists
          .savedBuilds('Anby')
          .find(({ gear }) => gear.discIds[1] === discs[0])!
        if (change === 'named') lists.renameBuild(id, 'Keep')
        else lists.remove(id)
        expectUnchanged(db, discs[6], 'conflict')
      }
    )

    it('if another tab saved a build under the same ID', () => {
      const { db, discs } = setupDiscs(3)
      reload(db).generatedBuildList.saveBuild({
        agent: 'Anby',
        name: 'Theirs',
        gear: gearOf(discs[2]),
      })
      expectUnchanged(db, discs[1], 'conflict')
      expect(list(reload(db))).toEqual([['Theirs', discs[2], 1000]])
    })

    it('in a tab that may not save', () => {
      const { db, discs } = setupFull()
      db.isCurrent = () => false
      expectUnchanged(db, discs[6], 'conflict')
    })
  })
})
