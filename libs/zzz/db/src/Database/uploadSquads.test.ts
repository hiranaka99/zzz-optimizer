import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { IDisc, IWengine } from '@genshin-optimizer/zzz/schema'
import type { DiscIds } from '../Interfaces'
import type { ZzzDatabase } from './Database'
import type { TargetHit } from './DataManagers/TeamDataManager'
import { getTeamTarget } from './DataManagers/TeamDataManager'
import { defaultOptConfig } from './defaultOptConfig'
import { previewZOOD } from './upload'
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
const engine: IWengine = {
  key: 'DeepSeaVisitor',
  level: 60,
  modification: 5,
  phase: 1,
  location: '',
  lock: false,
}

/** `n` makes every value of the squad, its settings and its results its own. */
function addSquad(
  db: ZzzDatabase,
  key: CharacterKey,
  n: number,
  { discId, wengineId }: { discId?: string; wengineId?: string } = {}
) {
  const generatedBuildListId = db.generatedBuildList.new({
    buildDate: n,
    builds: [{ value: n, discIds: { 1: discId } as DiscIds, wengineId }],
  })
  const optConfigId = db.optConfigs.new({ levelLow: n, generatedBuildListId })
  db.teams.set(key, {
    teammates: [{ characterKey: key, optConfigId }],
    enemyDef: n,
  })
  db.charMeta.set(key, { description: `Note ${n}` })
}

/** Everything the player sees of an Agent's squad, without internal IDs. */
function squad(db: ZzzDatabase, key: CharacterKey) {
  const team = db.teams.get(key)
  const config = db.optConfigs.get(team?.teammates[0].optConfigId)
  const list = db.generatedBuildList.get(config?.generatedBuildListId)
  return {
    enemyDef: team?.enemyDef,
    levelLow: config?.levelLow,
    results: list?.builds.map(({ value, discIds, wengineId }) => ({
      value,
      disc: db.discs.get(discIds['1'])?.setKey,
      wengine: db.wengines.get(wengineId)?.key,
    })),
    note: db.charMeta.get(key).description,
  }
}
/** What `squad` returns for `addSquad`. */
const expected = (n: number, disc?: string, wengine?: string) => ({
  enemyDef: n,
  levelLow: n,
  results: [{ value: n, disc, wengine }],
  note: `Note ${n}`,
})
const noSquad = {
  enemyDef: undefined,
  levelLow: undefined,
  results: undefined,
  note: '',
}

/** The stored records of the squads, byte for byte. */
const squadStorage = (db: ZzzDatabase) =>
  db.storage.entries.filter(([key]) =>
    /^zzz_(team|optConfig|generatedBuildList|charMeta)_/.test(key)
  )

describe('uploading squads without deleting', () => {
  it('leaves the squad, settings, results and note of an Agent as they are', () => {
    const db = newDatabase()
    addSquad(db, 'Anby', 1)
    const before = squadStorage(db)
    const other = newDatabase()
    addSquad(other, 'Anby', 2)
    importFile(db, file(other), { keep: true })
    expect(squadStorage(db)).toEqual(before)
  })

  it('gives an Agent without a squad the one from the file', () => {
    const db = newDatabase()
    addSquad(db, 'Anby', 1)
    const before = squadStorage(db)
    const other = newDatabase()
    addSquad(other, 'Nicole', 2)
    addSquad(other, 'Anby', 3)
    importFile(db, file(other), { keep: true })
    expect(squad(db, 'Nicole')).toEqual(expected(2))
    // Those of Anby in the file are not used, so they are not stored either.
    expect(db.optConfigs.size).toBe(2)
    expect(db.generatedBuildList.size).toBe(2)
    expect(squadStorage(db)).toEqual(expect.arrayContaining(before))
  })

  it('adds a note only where the Agent has none', () => {
    const db = newDatabase()
    db.charMeta.set('Anby', { description: 'Mine' })
    db.charMeta.set('Nicole', { collapsedOptCategories: ['a'] })
    const other = newDatabase()
    for (const key of ['Anby', 'Nicole', 'Billy'] as const)
      other.charMeta.set(key, {
        description: 'Theirs',
        collapsedOptCategories: ['b'],
      })
    importFile(db, file(other), { keep: true })
    expect(file(db).charMetas).toEqual([
      { id: 'Anby', description: 'Mine', collapsedOptCategories: [] },
      { id: 'Nicole', description: 'Theirs', collapsedOptCategories: ['a'] },
      { id: 'Billy', description: 'Theirs', collapsedOptCategories: ['b'] },
    ])
  })
})

describe('uploading squads with deleting', () => {
  it('replaces the squad with everything that belongs to it, and keeps those of other Agents', () => {
    const db = newDatabase()
    addSquad(db, 'Nicole', 1)
    addSquad(db, 'Anby', 2)
    const kept = squad(db, 'Nicole')
    const other = newDatabase()
    addSquad(other, 'Anby', 3)
    importFile(db, file(other))
    expect(squad(db, 'Anby')).toEqual(expected(3))
    expect(squad(db, 'Nicole')).toEqual(kept)
    expect(db.optConfigs.size).toBe(2)
    expect(db.generatedBuildList.size).toBe(2)
  })

  it('takes a squad without settings from the file as it is', () => {
    const db = newDatabase()
    addSquad(db, 'Anby', 1)
    // The file's settings are missing, and their ID means Anby's old ones.
    const teammates = [{ characterKey: 'Anby', optConfigId: 'zzz_optConfig_0' }]
    importFile(
      db,
      file(newDatabase(), { teams: [{ id: 'Anby', teammates, enemyDef: 2 }] })
    )
    expect(squad(db, 'Anby')).toEqual({
      ...noSquad,
      enemyDef: 2,
      note: 'Note 1',
    })
    expect(db.optConfigs.size).toBe(0)
    expect(db.generatedBuildList.size).toBe(0)
  })
})

describe.each([true, false])(
  'IDs of settings and results that mean those of another Agent (keep: %s)',
  (keep) => {
    it('leaves that Agent alone, and the file its own', () => {
      const db = newDatabase()
      addSquad(db, 'Nicole', 1)
      addSquad(db, 'Billy', 2)
      const before = squadStorage(db)
      const other = newDatabase()
      addSquad(other, 'Anby', 3)
      addSquad(other, 'Ellen', 4)
      expect(other.optConfigs.keys).toEqual(db.optConfigs.keys)
      importFile(db, file(other), { keep })
      expect(squadStorage(db)).toEqual(expect.arrayContaining(before))
      expect(squad(db, 'Anby')).toEqual(expected(3))
      expect(squad(db, 'Ellen')).toEqual(expected(4))
      expect(db.optConfigs.size).toBe(4)
      expect(db.generatedBuildList.size).toBe(4)
    })

    it('keeps settings that a stored squad shares with a replaced one', () => {
      const db = newDatabase()
      addSquad(db, 'Nicole', 1)
      const { optConfigId } = db.teams.get('Nicole')!.teammates[0]
      db.teams.set('Anby', {
        teammates: [{ characterKey: 'Anby', optConfigId }],
      })
      const other = newDatabase()
      addSquad(other, 'Anby', 2)
      importFile(db, file(other), { keep })
      expect(squad(db, 'Nicole')).toEqual(expected(1))
      expect(squad(db, 'Anby').levelLow).toBe(keep ? 1 : 2)
    })

    it('changes nothing when the same file is uploaded again', () => {
      const db = newDatabase()
      addSquad(db, 'Nicole', 1)
      addSquad(db, 'Anby', 2)
      const other = newDatabase()
      addSquad(other, 'Ellen', 3)
      addSquad(other, 'Anby', 4)
      // Nothing uses these.
      other.optConfigs.new({ levelLow: 5 })
      other.optConfigs.new({ levelLow: 6 })
      other.generatedBuildList.new({ buildDate: 7, builds: [] })
      importFile(db, file(other), { keep })
      const once = content(db)
      importFile(db, file(other), { keep })
      expect(content(db)).toEqual(once)
    })
  }
)

describe('a complete backup', () => {
  it.each([true, false])(
    'is the same again in an empty slot (keep: %s)',
    (keep) => {
      const source = newDatabase()
      source.discs.new({ ...disc, setKey: 'FangedMetal' })
      const discId = source.discs.new({ ...disc, location: 'Anby', lock: true })
      source.discs.new({ ...disc, trash: true })
      source.discs.remove('zzz_disc_0')
      source.wengines.new({ ...engine, location: 'Anby', lock: true })
      source.wengines.new({ ...engine, key: 'HellfireGears' })
      source.wengines.new(engine)
      const wengineId = source.wengines.new({
        ...engine,
        phase: 3,
        location: 'Nicole',
      })
      source.wengines.remove('zzz_wengine_1')
      const unused = source.optConfigs.new()
      addSquad(source, 'Nicole', 1, { wengineId })
      addSquad(source, 'Anby', 2, { discId, wengineId })
      addSquad(source, 'Billy', 3)
      // The squads, their settings and their results have different orders.
      const [nicole, anby] = [
        source.teams.get('Nicole')!,
        source.teams.get('Anby')!,
      ]
      const shared = nicole.teammates[0].optConfigId!
      source.teams.set('Nicole', {
        teammates: [
          {
            characterKey: 'Nicole',
            optConfigId: anby.teammates[0].optConfigId,
          },
          { characterKey: 'Anby', optConfigId: shared },
        ],
      })
      source.teams.set('Anby', {
        teammates: [{ characterKey: 'Anby', optConfigId: shared }],
        frames: [
          {
            ref: { sheet: 'stat', name: 'atk', dim: 'final' },
            multiplier: 2,
            critMode: 'crit',
            bonusStats: [
              { tag: { q: 'atk_', qt: 'combat' }, value: 0.1, disabled: true },
            ],
            conditionals: [],
            enemyStats: [{ tag: { q: 'res_' }, value: 0.2 }],
            description: 'Frame',
          },
        ],
      })
      // Nothing uses these.
      source.optConfigs.new({ levelLow: 4 })
      source.generatedBuildList.new({ buildDate: 5, builds: [] })
      source.optConfigs.remove(unused)
      source.dbMeta.set({ name: 'Backup', optCharKey: 'Anby' })
      source.displayDisc.set({ ascending: true })
      source.storage.setString('zzz_liveImport', 'linked')

      const db = newDatabase()
      importFile(db, file(source), { keep })
      expect(content(db)).toEqual(content(source))
      expect(JSON.stringify(file(db))).not.toContain('linked')
    }
  )
})

describe.each([true, false])(
  'a squad that only opening Optimize created (keep: %s)',
  (keep) => {
    /** What the app stores before the player changes anything. */
    function openOptimize(db: ZzzDatabase, key: CharacterKey, search = true) {
      db.teams.getOrCreate(key)
      if (!search) return
      const id = db.optConfigs.new(defaultOptConfig(key))
      db.teams.setTeammateOptConfigId(key, key, id)
    }

    it.each([true, false])(
      'counts as none, and leaves nothing behind (with search settings: %s)',
      (search) => {
        const db = newDatabase()
        addSquad(db, 'Nicole', 1)
        openOptimize(db, 'Anby', search)
        const other = newDatabase()
        addSquad(other, 'Billy', 2)
        addSquad(other, 'Anby', 3)
        const upload = file(other)
        expect(importFile(db, upload, { keep }).squads).toEqual({
          import: 2,
          new: ['Billy', 'Anby'],
          unchanged: [],
          replaced: [],
          kept: [],
          notInImport: 1,
          beforeMerge: 1,
          replacedNotes: [],
          keepGearOn: [],
          keepGearOff: [],
          omittedTeammates: [],
        })
        expect(squad(db, 'Anby')).toEqual(expected(3))
        expect(db.teams.size).toBe(3)
        expect(db.optConfigs.size).toBe(3)
        expect(db.generatedBuildList.size).toBe(3)
        const once = content(db)
        expect(importFile(db, upload, { keep }).squads).toMatchObject({
          new: [],
          unchanged: ['Billy', 'Anby'],
          beforeMerge: 3,
        })
        expect(content(db)).toEqual(once)
      }
    )

    it('is the same again when it comes from a file', () => {
      const other = newDatabase()
      openOptimize(other, 'Anby')
      const db = newDatabase()
      expect(importFile(db, file(other), { keep }).squads.new).toEqual(['Anby'])
      const once = content(db)
      expect(importFile(db, file(other), { keep }).squads).toMatchObject({
        new: [],
        unchanged: ['Anby'],
        beforeMerge: 1,
      })
      expect(content(db)).toEqual(once)
    })

    it.each([
      ['enemy', (db: ZzzDatabase) => db.teams.set('Anby', { enemyDef: 70 })],
      [
        'teammate',
        (db: ZzzDatabase) => db.teams.setTeammate('Anby', 'Billy', 0),
      ],
      ['Bangboo', (db: ZzzDatabase) => db.teams.setBangboo('Anby', 'Snap')],
      [
        'target',
        (db: ZzzDatabase) =>
          db.teams.setTargetHit('Anby', {
            sheet: 'stat',
            name: 'atk',
            dim: 'final',
          }),
      ],
      [
        'filter',
        (db: ZzzDatabase) =>
          db.optConfigs.set('zzz_optConfig_0', { allowRainbow: true }),
      ],
      [
        'search',
        (db: ZzzDatabase) =>
          db.optConfigs.set('zzz_optConfig_0', {
            generatedBuildListId: db.generatedBuildList.new({
              buildDate: 1,
              builds: [],
            }),
          }),
      ],
    ])('is a real squad once the player changes the %s', (_, edit) => {
      const db = newDatabase()
      openOptimize(db, 'Anby')
      const untouched = content(db)
      edit(db)
      expect(content(db)).not.toEqual(untouched)
      const before = squadStorage(db)
      const other = newDatabase()
      addSquad(other, 'Anby', 2)
      const { squads } = importFile(db, file(other), { keep })
      expect(squads).toMatchObject({
        new: [],
        [keep ? 'kept' : 'replaced']: ['Anby'],
        beforeMerge: 1,
      })
      if (keep) expect(squadStorage(db)).toEqual(expect.arrayContaining(before))
    })
  }
)

it.each([true, false])(
  'brings the Stunned state of each hit and keeps the current and previous targets distinct (keep: %s)',
  (keep) => {
    const other = newDatabase()
    const hit = (name: string, stunned: boolean, count = 2): TargetHit => ({
      ref: { sheet: 'Anby', name, dim: 'standardDmg' },
      count,
      stunned,
    })
    const hits = [
      hit('BasicAttackTurboVolt_0', true),
      hit('BasicAttackTurboVolt_0', false),
      hit('ChainAttackElectroEngine_0', true, 1.5),
    ]
    addSquad(other, 'Anby', 1)
    other.teams.setTargetHits('Anby', hits)
    other.teams.setTargetName('Anby', 'Stun window')
    const search = { targetName: 'Earlier search', hits: hits.slice(1) }
    other.generatedBuildList.set(other.generatedBuildList.keys[0], search)
    const db = newDatabase()
    importFile(db, file(other), { keep })
    expect(db.teams.get('Anby')).toEqual(other.teams.get('Anby'))
    expect(getTeamTarget(db.teams.get('Anby')!)).toMatchObject({
      name: 'Stun window',
      hits,
    })
    expect(db.generatedBuildList.values[0]).toMatchObject(search)
    expect(importFile(db, file(other), { keep }).squads.unchanged).toEqual([
      'Anby',
    ])
  }
)

it.each([true, false])(
  'compares the Bangboo of a squad with the one in the file (keep: %s)',
  (keep) => {
    const withBangboo = (activeSkill: number) => {
      const db = newDatabase()
      addSquad(db, 'Anby', 1)
      db.teams.setBangboo('Anby', 'Snap')
      db.teams.setBangbooLevels('Anby', { activeSkill })
      db.teams.setBangbooConditional('Anby', 'Anby', 'superstar', 1)
      return db
    }
    const db = withBangboo(3)
    const before = squadStorage(db)
    const { squads } = importFile(db, file(withBangboo(3)), { keep })
    expect(squads.unchanged).toEqual(['Anby'])
    expect(squadStorage(db)).toEqual(before)

    const other = importFile(db, file(withBangboo(4)), { keep })
    expect(other.squads[keep ? 'kept' : 'replaced']).toEqual(['Anby'])
    expect(db.teams.get('Anby')!.bangboo).toMatchObject({
      activeSkill: keep ? 3 : 4,
      conditionals: [{ src: 'Anby', condKey: 'superstar', condValue: 1 }],
    })
  }
)

// No formula read the enemy's level (#728)
describe.each([true, false])(
  'an older file with an enemy level (keep: %s)',
  (keep) => {
    function olderFile(n: number, enemyLvl: number) {
      const other = newDatabase()
      addSquad(other, 'Anby', n)
      const upload = file(other)
      upload.teams[0].enemyLvl = enemyLvl
      return upload
    }

    it('gives a squad without the level, also in a download', () => {
      const db = newDatabase()
      const { squads } = importFile(db, olderFile(2, 60), { keep })
      expect(squads.new).toEqual(['Anby'])
      expect(squad(db, 'Anby')).toEqual(expected(2))
      expect(JSON.stringify(squadStorage(db))).not.toContain('enemyLvl')
      expect(JSON.stringify(file(db))).not.toContain('enemyLvl')
    })

    it('changes nothing if a squad differs only by the level', () => {
      const db = newDatabase()
      addSquad(db, 'Anby', 1)
      const before = squadStorage(db)
      const { squads } = importFile(db, olderFile(1, 60), { keep })
      expect(squads).toMatchObject({
        unchanged: ['Anby'],
        replaced: [],
        kept: [],
      })
      expect(squadStorage(db)).toEqual(before)
    })
  }
)

it.each([true, false])(
  'leaves out settings and results that no squad uses, unless the slot has none (keep: %s)',
  (keep) => {
    const unused = (n: number) => {
      const db = newDatabase()
      for (let i = 0; i < n; i++) {
        db.optConfigs.new({ levelLow: i })
        db.generatedBuildList.new({ buildDate: n, builds: [] })
      }
      addSquad(db, 'Anby', n)
      return file(db)
    }
    const db = newDatabase()
    addSquad(db, 'Nicole', 1)
    for (const n of [2, 3, 4]) importFile(db, unused(n), { keep })
    expect(db.optConfigs.size).toBe(2)
    expect(db.generatedBuildList.size).toBe(2)
    expect(squad(db, 'Anby')).toEqual(expected(keep ? 2 : 4))

    const empty = newDatabase()
    importFile(empty, unused(2), { keep })
    expect(empty.optConfigs.size).toBe(3)
    importFile(empty, unused(2), { keep })
    expect(empty.optConfigs.size).toBe(3)
    expect(empty.generatedBuildList.size).toBe(3)
  }
)

describe('the squad counts', () => {
  it('list what happens to the squads of the file in both modes', () => {
    const agents = ['Anby', 'Nicole', 'Billy', 'Koleda'] as const
    const other = newDatabase()
    // Other IDs than in the database, which must not count as a change.
    addSquad(other, 'Ellen', 9)
    agents
      .slice(0, 3)
      .reverse()
      .forEach((key) => addSquad(other, key, agents.indexOf(key)))
    other.optConfigs.set(other.teams.get('Nicole')!.teammates[0].optConfigId!, {
      levelLow: 8,
    })
    const upload = file(other)
    upload.teams.push({ id: 'NewAgent', teammates: [] })

    for (const keep of [true, false]) {
      const db = newDatabase()
      agents.forEach((key, i) => addSquad(db, key, i))
      const { squads } = importFile(db, upload, { keep })
      expect(squads).toEqual({
        import: 4,
        new: ['Ellen'],
        unchanged: ['Billy', 'Anby'],
        replaced: keep ? [] : ['Nicole'],
        kept: keep ? ['Nicole'] : [],
        notInImport: 1,
        beforeMerge: 4,
        replacedNotes: [],
        keepGearOn: [],
        keepGearOff: [],
        omittedTeammates: [],
      })
      expect(squad(db, 'Nicole').levelLow).toBe(keep ? 1 : 8)
      const again = importFile(db, upload, { keep }).squads
      expect(again.replaced).toEqual([])
      expect(again.unchanged).toHaveLength(keep ? 3 : 4)
    }
  })

  it.each([
    ['squad', (db: ZzzDatabase) => db.teams.set('Anby', { enemyDef: 2 })],
    [
      'settings',
      (db: ZzzDatabase) => db.optConfigs.set('zzz_optConfig_0', { slot4: [] }),
    ],
    [
      'results',
      (db: ZzzDatabase) =>
        db.generatedBuildList.set('zzz_generatedBuildList_0', { builds: [] }),
    ],
    [
      'missing results',
      (db: ZzzDatabase) =>
        db.optConfigs.set('zzz_optConfig_0', {
          generatedBuildListId: undefined,
        }),
    ],
  ])('name an Agent of whom only this differs: %s', (_, change) => {
    const db = newDatabase()
    addSquad(db, 'Anby', 1)
    const other = newDatabase()
    addSquad(other, 'Anby', 1)
    change(other)
    expect(importFile(db, file(other)).squads.replaced).toEqual(['Anby'])
    expect(importFile(db, file(other)).squads.replaced).toEqual([])
  })

  it('name the Agents whose note is replaced', () => {
    const db = newDatabase()
    for (const key of ['Anby', 'Billy', 'Koleda'] as const)
      db.charMeta.set(key, { description: 'Mine' })
    db.charMeta.set('Nicole', { collapsedOptCategories: ['a'] })
    const other = newDatabase()
    other.charMeta.set('Anby', { description: 'Theirs' })
    other.charMeta.set('Billy', {
      description: 'Mine',
      collapsedOptCategories: ['a'],
    })
    // An empty note replaces the player's as well.
    other.charMeta.set('Koleda', { description: '' })
    other.charMeta.set('Nicole', { description: 'Theirs' })
    const names = (keep: boolean) =>
      previewZOOD(db, file(other), keep, false).importResult.squads
        .replacedNotes
    expect(names(true)).toEqual([])
    expect(names(false)).toEqual(['Anby', 'Koleda'])
    importFile(db, file(other))
    expect(names(false)).toEqual([])
  })

  it('name the Agents whose gear protection changes', () => {
    const db = newDatabase()
    // Anby: unset -> true; Billy: false -> true (only when replacing);
    // Nicole: true -> false (only when replacing); Koleda: true, omitted -> stays true;
    // Ellen: true -> true (no change); Grace: none -> true (both modes)
    db.charMeta.set('Anby', { description: 'Mine' })
    db.charMeta.set('Billy', { keepGear: false })
    db.charMeta.set('Nicole', { keepGear: true })
    db.charMeta.set('Koleda', { description: 'Mine', keepGear: true })
    db.charMeta.set('Ellen', { keepGear: true })

    const other = newDatabase()
    other.charMeta.set('Anby', { keepGear: true })
    other.charMeta.set('Billy', { keepGear: true })
    other.charMeta.set('Nicole', { keepGear: false })
    other.charMeta.set('Koleda', { description: 'Theirs' })
    other.charMeta.set('Ellen', { keepGear: true })
    other.charMeta.set('Grace', { keepGear: true })

    const upload = file(other)
    const preview = (keep: boolean) => {
      const { keepGearOn, keepGearOff } = previewZOOD(db, upload, keep, false)
        .importResult.squads
      return { keepGearOn, keepGearOff }
    }
    expect(preview(true)).toEqual({
      keepGearOn: ['Anby', 'Grace'],
      keepGearOff: [],
    })
    expect(preview(false)).toEqual({
      keepGearOn: ['Anby', 'Billy', 'Grace'],
      keepGearOff: ['Nicole'],
    })
    importFile(db, upload)
    expect(db.charMeta.get('Koleda').keepGear).toBe(true)
    expect(db.charMeta.get('Nicole').keepGear).toBe(false)
    expect(preview(false)).toEqual({ keepGearOn: [], keepGearOff: [] })
  })

  it('name nobody when discs and W-Engines are not matched and get other IDs', () => {
    const db = newDatabase()
    const other = newDatabase()
    addSquad(other, 'Anby', 1, {
      discId: other.discs.new(disc),
      wengineId: other.wengines.new(engine),
    })
    importFile(db, file(other))
    const { squads, discs } = importFile(db, file(other), { ignoreDups: true })
    expect(discs.new).toHaveLength(1)
    expect(squads.unchanged).toEqual(['Anby'])
  })
})

describe('saved results after an upload', () => {
  const discSets = ['SwingJazz', 'FangedMetal', 'PufferElectro'] as const
  const wengines = ['DeepSeaVisitor', 'HellfireGears', 'SteamOven'] as const

  /** The first squad uses the first disc and W-Engine, and so on. */
  function withGear(order: number[], agents: CharacterKey[], n: number) {
    const db = newDatabase()
    for (const i of order) {
      db.discs.new({ ...disc, setKey: discSets[i] })
      db.wengines.new({ ...engine, key: wengines[i] })
    }
    agents.forEach((key, i) =>
      addSquad(db, key, n + i, {
        discId: db.discs.keys[i],
        wengineId: db.wengines.keys[i],
      })
    )
    return db
  }

  describe.each([
    { keep: true, ignoreDups: false },
    { keep: false, ignoreDups: false },
    { keep: true, ignoreDups: true },
    { keep: false, ignoreDups: true },
  ])('(keep: $keep, ignoreDups: $ignoreDups)', (options) => {
    it.each(['Zenless Optimizer', 'Scanner'])(
      'show the right gear if the IDs collide with those of a file from %s',
      (source) => {
        const db = withGear([0, 1], ['Anby', 'Nicole'], 1)
        const other = withGear([1, 2, 0], ['Billy', 'Ellen', 'Anby'], 3)
        const stored = db.wengines.keys[1]
        const local = db.generatedBuildList.keys[1]
        // Billy's first row upgrades Nicole's W-Engine unless copies are requested.
        other.wengines.set(other.wengines.keys[0], { phase: 2 })
        importFile(db, file(other, { source }), options)
        const { keep, ignoreDups } = options
        expect(squad(db, 'Nicole')).toEqual(
          expected(2, discSets[1], wengines[1])
        )
        expect(squad(db, 'Billy')).toEqual(
          expected(3, discSets[1], wengines[1])
        )
        expect(squad(db, 'Ellen')).toEqual(
          expected(4, discSets[2], wengines[2])
        )
        expect(squad(db, 'Anby')).toEqual(
          expected(keep ? 1 : 5, discSets[0], wengines[0])
        )
        expect(db.generatedBuildList.get(local)?.builds[0].wengineId).toBe(
          stored
        )
        expect(db.wengines.get(stored)?.phase).toBe(ignoreDups ? 1 : 2)
        expect(db.discs.size).toBe(ignoreDups ? 5 : 3)
      }
    )
  })

  it('follow a disc whose ID the file gives to two', () => {
    const other = withGear([0], ['Anby'], 1)
    const [first] = file(other).discs
    const discs = [first, { ...first, setKey: 'FangedMetal' }]
    const db = newDatabase()
    importFile(db, file(other, { discs }))
    expect(db.discs.size).toBe(2)
    expect(squad(db, 'Anby')).toEqual(expected(1, discSets[0], wengines[0]))
  })

  it.each([true, false])(
    'show an empty place for gear that the file does not have (keep: %s)',
    (keep) => {
      const db = withGear([0], ['Nicole'], 1)
      const other = withGear([1], ['Anby'], 2)
      importFile(db, file(other, { discs: [], wengines: [] }), { keep })
      expect(squad(db, 'Anby')).toEqual(expected(2))
      expect(squad(db, 'Nicole')).toEqual(expected(1, discSets[0], wengines[0]))
    }
  )

  it('lose only the gear that the upload removes', () => {
    const db = withGear([0, 1], ['Anby', 'Nicole'], 1)
    const other = newDatabase()
    other.discs.new({ ...disc, setKey: discSets[1] })
    other.wengines.new({ ...engine, key: wengines[1] })
    importFile(db, file(other))
    expect(squad(db, 'Anby')).toEqual(expected(1))
    expect(squad(db, 'Nicole')).toEqual(expected(2, discSets[1], wengines[1]))
  })
})

describe('squads with unknown teammates', () => {
  it.each([true, false])(
    'imports squads without 1 or 2 unknown teammates, preserving target, settings, enemy, Bangboo and known teammates (keep: %s)',
    (keep) => {
      const other = newDatabase()
      addSquad(other, 'Anby', 1)
      other.teams.setTargetHit('Anby', {
        sheet: 'stat',
        name: 'atk',
        dim: 'final',
      })
      other.teams.setBangboo('Anby', 'Snap')
      other.teams.setBangbooConditional('Anby', 'Anby', 'superstar', 1)
      addSquad(other, 'AstraYao', 2)
      other.teams.setTargetHit('AstraYao', {
        sheet: 'stat',
        name: 'hp',
        dim: 'final',
      })
      other.teams.setTargetAgent('AstraYao', 'Nicole')
      addSquad(other, 'Billy', 3)
      other.teams.setTargetHit('Billy', {
        sheet: 'stat',
        name: 'def',
        dim: 'final',
      })
      const unknownConfigId = other.optConfigs.new({ levelLow: 99 })

      const upload = file(other)
      const find = (id: string) =>
        upload.teams.find((t: { id: string }) => t.id === id)

      // 1 unknown teammate in middle + unknown conditionals + unknown targetAgent
      const anby = find('Anby')
      anby.teammates.push(
        { characterKey: 'FutureAgent', optConfigId: unknownConfigId },
        { characterKey: 'Nicole' }
      )
      anby.targetAgent = 'FutureAgent'
      anby.bangboo.conditionals.push({
        src: 'FutureAgent',
        condKey: 'superstar',
        condValue: 1,
      })
      anby.frames[0].conditionals.push(
        {
          sheet: 'FutureAgent',
          src: 'FutureAgent',
          dst: null,
          condKey: 'buff',
          condValue: 1,
        },
        {
          sheet: 'Nicole',
          src: 'Nicole',
          dst: 'FutureAgent',
          condKey: 'bulletsOrFieldHit',
          condValue: 1,
        },
        {
          sheet: 'Nicole',
          src: 'Nicole',
          dst: 'Anby',
          condKey: 'bulletsOrFieldHit',
          condValue: 1,
        }
      )

      // 1 unknown teammate while targetAgent points to a known teammate
      const astra = find('AstraYao')
      astra.teammates.push(
        { characterKey: 'FutureSupport' },
        { characterKey: 'Nicole' }
      )

      // 2 distinct unknown teammates
      const billy = find('Billy')
      billy.teammates.push(
        { characterKey: 'FutureA' },
        { characterKey: 'FutureB' }
      )

      // Unknown squad owner is still skipped cleanly.
      upload.teams.push({
        id: 'NewAgent',
        teammates: [{ characterKey: 'NewAgent' }, { characterKey: 'Anby' }],
      })

      const db = newDatabase()
      const { squads } = importFile(db, upload, { keep })
      expect(squads).toMatchObject({
        import: 3,
        new: ['Anby', 'AstraYao', 'Billy'],
        unchanged: [],
        replaced: [],
        kept: [],
        omittedTeammates: [
          { agent: 'Anby', teammates: ['FutureAgent'] },
          { agent: 'AstraYao', teammates: ['FutureSupport'] },
          { agent: 'Billy', teammates: ['FutureA', 'FutureB'] },
        ],
      })

      expect(db.teams.get('NewAgent' as never)).toBeUndefined()
      // Unknown teammate's optConfigId is not imported as an orphan config.
      expect(db.optConfigs.size).toBe(3)

      const importedAnby = db.teams.get('Anby')!
      expect(importedAnby.teammates.map((t) => t.characterKey)).toEqual([
        'Anby',
        'Nicole',
      ])
      expect(importedAnby).not.toHaveProperty('targetAgent')
      expect(getTeamTarget(importedAnby).hits).toEqual([
        { ref: { sheet: 'stat', name: 'atk', dim: 'final' }, count: 1 },
      ])
      expect(importedAnby.frames[0].conditionals).toEqual([
        {
          sheet: 'Nicole',
          src: 'Nicole',
          dst: 'Anby',
          condKey: 'bulletsOrFieldHit',
          condValue: 1,
        },
      ])
      expect(importedAnby.bangboo).toMatchObject({
        key: 'Snap',
        conditionals: [{ src: 'Anby', condKey: 'superstar', condValue: 1 }],
      })
      expect(squad(db, 'Anby')).toEqual(expected(1))

      const importedAstra = db.teams.get('AstraYao')!
      expect(importedAstra.teammates.map((t) => t.characterKey)).toEqual([
        'AstraYao',
        'Nicole',
      ])
      expect(importedAstra.targetAgent).toBe('Nicole')
      expect(squad(db, 'AstraYao')).toEqual(expected(2))

      const importedBilly = db.teams.get('Billy')!
      expect(importedBilly.teammates.map((t) => t.characterKey)).toEqual([
        'Billy',
      ])
      expect(squad(db, 'Billy')).toEqual(expected(3))
    }
  )

  it.each([true, false])(
    'reports omitted teammates for replaced and unchanged squads, but not kept ones (keep: %s)',
    (keep) => {
      const db = newDatabase()
      addSquad(db, 'Anby', 1)
      db.teams.setTeammate('Anby', 'Billy', 0)
      addSquad(db, 'Nicole', 2)
      db.teams.setTeammate('Nicole', 'Billy', 0)

      const other = newDatabase()
      addSquad(other, 'Anby', 10)
      other.teams.setTeammate('Anby', 'Nicole', 0)
      addSquad(other, 'Nicole', 2)
      other.teams.setTeammate('Nicole', 'Billy', 0)
      addSquad(other, 'Ellen', 3)

      const upload = file(other)
      for (const team of upload.teams)
        team.teammates.push({ characterKey: 'FutureAgent' })

      const { squads } = importFile(db, upload, { keep })
      expect(squads).toMatchObject({
        import: 3,
        new: ['Ellen'],
        unchanged: ['Nicole'],
        replaced: keep ? [] : ['Anby'],
        kept: keep ? ['Anby'] : [],
        omittedTeammates: [
          ...(keep ? [] : [{ agent: 'Anby', teammates: ['FutureAgent'] }]),
          { agent: 'Nicole', teammates: ['FutureAgent'] },
          { agent: 'Ellen', teammates: ['FutureAgent'] },
        ],
      })
      expect(
        db.teams.get('Anby')!.teammates.map((t) => t.characterKey)
      ).toEqual(keep ? ['Anby', 'Billy'] : ['Anby', 'Nicole'])
    }
  )

  it('deduplicates repeated unknown teammates in the same squad', () => {
    const other = newDatabase()
    addSquad(other, 'Anby', 1)
    const upload = file(other)
    upload.teams[0].teammates.push(
      { characterKey: 'FutureAgent' },
      { characterKey: 'FutureAgent' }
    )
    const db = newDatabase()
    const { squads } = importFile(db, upload)
    expect(squads.omittedTeammates).toEqual([
      { agent: 'Anby', teammates: ['FutureAgent'] },
    ])
  })
})
