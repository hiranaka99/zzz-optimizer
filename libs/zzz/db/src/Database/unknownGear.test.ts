import {
  createTestSandboxStorage,
  DBLocalStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import type { IDisc } from '@genshin-optimizer/zzz/schema'
import type { DiscIds } from '../Interfaces'
import { ZzzDatabase } from './Database'
import { initialWengine } from './DataManagers/WengineDataManager'
import { currentDBVersion } from './migrate'
import { deleteData, replaceWith } from './slotCopy'
import { isUntouched } from './untouched'
import { importZOOD, previewZOOD } from './upload'
import { newDatabase, squadWithResults, upload } from './uploadTestUtils'

const disc = {
  setKey: 'SwingJazz',
  rarity: 'S',
  level: 15,
  slotKey: '5',
  mainStatKey: 'pen_',
  substats: [{ key: 'crit_', upgrades: 2 }],
  location: '',
  lock: false,
  trash: false,
}

describe('reading unknown values from storage', () => {
  afterEach(() => {
    localStorage.clear()
  })

  it('keeps unknown stored discs, W-Engines and Agents untouched, hides them, counts them, and still repairs partial legacy discs', () => {
    const storage = createTestSandboxStorage()
    storage.setDBVersion(currentDBVersion)
    const unknownDiscs = [
      { ...disc, setKey: 'NewSet' },
      { ...disc, slotKey: '7' },
      { ...disc, rarity: 'SS' },
      { ...disc, mainStatKey: 'luck_' },
      { ...disc, mainStatKey: 'crit_dmg_' },
      {
        ...disc,
        substats: [
          { key: 'crit_', upgrades: 1 },
          { key: 'shear_', upgrades: 2 },
        ],
      },
      { ...disc, location: 'NewAgent' },
    ]
    const rawUnknownDiscs = unknownDiscs.map((row) => JSON.stringify(row))
    rawUnknownDiscs.forEach((raw, i) => storage.setString(`zzz_disc_${i}`, raw))
    // A legacy partial disc with no unknown keys still repairs on hydrate.
    storage.set('zzz_disc_7', { rarity: 'A' })
    const rawChar = JSON.stringify({ key: 'NewAgent', level: 60 })
    const rawWengine = JSON.stringify({ key: 'NewEngine', level: 60 })
    const rawWengineUnknownOwner = JSON.stringify({
      ...initialWengine('TheRestrained'),
      location: 'NewAgent',
    })
    storage.setString('zzz_character_NewAgent', rawChar)
    storage.set('zzz_character_Anby', { key: 'Anby', level: 60 })
    storage.setString('zzz_wengine_0', rawWengine)
    storage.setString('zzz_wengine_1', rawWengineUnknownOwner)
    storage.set('zzz_wengine_2', { key: 'SteamOven', level: 60 })
    // Corrupt entries without known/unknown game keys are still removed.
    storage.setString('zzz_disc_corrupt', '{')
    storage.setString('zzz_wengine_corrupt', '{')
    storage.setString('zzz_wengine_missingKey', '{}')
    storage.setString('zzz_character_corrupt', 'null')

    const db = new ZzzDatabase(1, storage)
    const repairedLegacy = {
      setKey: 'AstralVoice',
      rarity: 'A',
      level: 0,
      slotKey: '1',
      mainStatKey: 'hp',
      substats: [],
      location: '',
      lock: false,
      trash: false,
    }
    expect(db.discs.values).toEqual([{ ...repairedLegacy, id: 'zzz_disc_7' }])
    expect(storage.get('zzz_disc_7')).toEqual(repairedLegacy)
    rawUnknownDiscs.forEach((raw, i) => {
      expect(storage.getString(`zzz_disc_${i}`)).toBe(raw)
      expect(db.discs.get(`zzz_disc_${i}`)).toBeUndefined()
    })
    expect(db.chars.keys).toEqual(['Anby'])
    expect(db.wengines.keys).toEqual(['zzz_wengine_2'])
    expect(storage.getString('zzz_character_NewAgent')).toBe(rawChar)
    expect(storage.getString('zzz_wengine_0')).toBe(rawWengine)
    expect(storage.getString('zzz_wengine_1')).toBe(rawWengineUnknownOwner)
    expect(storage.getString('zzz_disc_corrupt')).toBeUndefined()
    expect(storage.getString('zzz_wengine_corrupt')).toBeUndefined()
    expect(storage.getString('zzz_wengine_missingKey')).toBeUndefined()
    expect(storage.getString('zzz_character_corrupt')).toBeUndefined()
    expect(db.skippedUnknown).toEqual({
      discs: rawUnknownDiscs.length,
      wengines: 2,
      characters: 1,
    })

    // Generating new IDs and direct sets/clears must never overwrite skipped IDs.
    const addedDisc = db.discs.new(disc as IDisc)
    expect(addedDisc).toBe('zzz_disc_8')
    expect(db.discs.generateKey(new Set(['zzz_disc_7']))).toBe('zzz_disc_8')
    expect(db.discs.set('zzz_disc_0', disc as IDisc)).toBe(false)
    expect(storage.getString('zzz_disc_0')).toBe(rawUnknownDiscs[0])

    const addedWengine = db.wengines.new(initialWengine('TheRestrained'))
    expect(addedWengine).toBe('zzz_wengine_3')
    expect(db.wengines.generateKey(new Set(['zzz_wengine_2']))).toBe(
      'zzz_wengine_3'
    )
    expect(
      db.wengines.set('zzz_wengine_0', initialWengine('TheRestrained'))
    ).toBe(false)
    expect(storage.getString('zzz_wengine_0')).toBe(rawWengine)

    db.discs.clear()
    db.wengines.clear()
    expect(storage.getString('zzz_disc_0')).toBe(rawUnknownDiscs[0])
    expect(storage.getString('zzz_wengine_0')).toBe(rawWengine)
  })

  it('handles saved builds and squads referencing skipped gear or unknown Agents safely', () => {
    const storage = createTestSandboxStorage()
    storage.setDBVersion(currentDBVersion)
    const rawDisc = JSON.stringify({ ...disc, setKey: 'NewSet' })
    const rawWengine = JSON.stringify({
      ...initialWengine('TheRestrained'),
      key: 'NewEngine',
    })
    const rawFutureTeam = JSON.stringify({
      teammates: [{ characterKey: 'FutureAgent' }],
      frames: [],
      enemyDef: 953,
      enemyStunMultiplier: 150,
    })
    const rawFutureBuild = JSON.stringify({
      agent: 'FutureAgent',
      name: 'Future build',
      buildDate: 0,
      savedDate: 1766620800000,
      builds: [{ wengineId: 'zzz_wengine_0', discIds: { '5': 'zzz_disc_0' } }],
    })
    storage.setString('zzz_disc_0', rawDisc)
    storage.setString('zzz_wengine_0', rawWengine)
    storage.setString('zzz_team_FutureAgent', rawFutureTeam)
    storage.setString('zzz_generatedBuildList_0', rawFutureBuild)
    storage.set('zzz_generatedBuildList_1', {
      agent: 'Anby',
      name: 'Anby mixed build',
      buildDate: 0,
      savedDate: 1766620800000,
      builds: [{ wengineId: 'zzz_wengine_0', discIds: { '5': 'zzz_disc_0' } }],
    })

    const db = new ZzzDatabase(1, storage)
    expect(storage.getString('zzz_disc_0')).toBe(rawDisc)
    expect(storage.getString('zzz_wengine_0')).toBe(rawWengine)
    expect(storage.getString('zzz_team_FutureAgent')).toBe(rawFutureTeam)
    expect(storage.getString('zzz_generatedBuildList_0')).toBe(rawFutureBuild)
    expect(
      db.generatedBuildList.get('zzz_generatedBuildList_0')
    ).toBeUndefined()
    expect(db.generatedBuildList.get('zzz_generatedBuildList_1')).toBeDefined()
    expect(db.generatedBuildList.generateKey()).not.toBe(
      'zzz_generatedBuildList_0'
    )
  })

  it('preserves unknown extra top-level squad fields across load, edit, and reload', () => {
    const storage = createTestSandboxStorage()
    storage.setDBVersion(currentDBVersion)
    const futureFeature = { mode: 'turbo', tiers: [1, 2, 3], active: true }
    storage.set('zzz_team_Anby', {
      teammates: [{ characterKey: 'Anby' }],
      frames: [],
      enemyDef: 953,
      enemyStunMultiplier: 150,
      futureFeature,
      futureFlag: 'enabled',
    })

    const db = new ZzzDatabase(1, storage, validation)
    expect(JSON.parse(storage.getString('zzz_team_Anby')!)).toMatchObject({
      futureFeature,
      futureFlag: 'enabled',
    })

    db.teams.set('Anby', { enemyDef: 800 })
    const afterEdit = JSON.parse(storage.getString('zzz_team_Anby')!)
    expect(afterEdit.enemyDef).toBe(800)
    expect(afterEdit.futureFeature).toEqual(futureFeature)
    expect(afterEdit.futureFlag).toBe('enabled')

    const reloaded = new ZzzDatabase(1, storage, validation)
    expect(reloaded.teams.get('Anby')).toMatchObject({
      enemyDef: 800,
      futureFeature,
      futureFlag: 'enabled',
    })
  })

  it('preserves skipped unknown entries across slot backup, swap, and upload, and clears them on deleteData', async () => {
    const rawDisc = JSON.stringify({ ...disc, setKey: 'NewSet' })
    const rawWengine = JSON.stringify({
      ...initialWengine('TheRestrained'),
      key: 'NewEngine',
    })
    const rawChar = JSON.stringify({ key: 'FutureAgent', level: 60 })

    const liveStorage = new DBLocalStorage(localStorage)
    liveStorage.setDBVersion(currentDBVersion)
    liveStorage.setString('zzz_disc_0', rawDisc)
    liveStorage.setString('zzz_wengine_0', rawWengine)
    liveStorage.setString('zzz_character_FutureAgent', rawChar)
    const slot1 = new ZzzDatabase(1, liveStorage)
    expect(isUntouched(slot1)).toBe(false)
    expect(slot1.skippedUnknown).toEqual({
      discs: 1,
      wengines: 1,
      characters: 1,
    })

    await slot1.toExtraLocalDB()
    const fromBackup = ZzzDatabase.loadBackup(1)
    expect(fromBackup['zzz_disc_0']).toBe(rawDisc)
    expect(fromBackup['zzz_wengine_0']).toBe(rawWengine)
    expect(fromBackup['zzz_character_FutureAgent']).toBe(rawChar)

    const slot2 = new ZzzDatabase(2, new SandboxStorage())
    slot2.discs.new(disc as IDisc)
    expect(slot2.swapStorage(slot1)).toBe(true)
    expect(localStorage.getItem('zzz_disc_0')).not.toBe(rawDisc)
    expect(localStorage.getItem('zzz_wengine_0')).toBeNull()
    expect(localStorage.getItem('zzz_character_FutureAgent')).toBeNull()
    expect(slot1.storage.getString('zzz_disc_0')).toBe(rawDisc)
    expect(slot1.storage.getString('zzz_wengine_0')).toBe(rawWengine)
    expect(slot1.storage.getString('zzz_character_FutureAgent')).toBe(rawChar)

    expect(slot1.swapStorage(slot2)).toBe(true)
    expect(localStorage.getItem('zzz_disc_0')).toBe(rawDisc)
    expect(localStorage.getItem('zzz_wengine_0')).toBe(rawWengine)
    expect(localStorage.getItem('zzz_character_FutureAgent')).toBe(rawChar)

    const { importedDatabase } = previewZOOD(
      slot1,
      {
        format: 'ZOD',
        dbVersion: currentDBVersion,
        version: 1,
        source: 'Zenless Optimizer',
        discs: [{ ...disc, id: 'zzz_disc_0' } as IDisc],
        wengines: [{ ...initialWengine('TheRestrained'), id: 'zzz_wengine_0' }],
      },
      false,
      false
    )
    expect(await replaceWith(slot1, importedDatabase)).toBe(true)
    expect(localStorage.getItem('zzz_disc_0')).toBe(rawDisc)
    expect(localStorage.getItem('zzz_wengine_0')).toBe(rawWengine)
    expect(localStorage.getItem('zzz_character_FutureAgent')).toBe(rawChar)
    expect(importedDatabase.discs.keys).toEqual(['zzz_disc_1'])
    expect(importedDatabase.wengines.keys).toEqual(['zzz_wengine_1'])

    const cleared = (await deleteData(importedDatabase)) as ZzzDatabase
    expect(cleared).toBeTruthy()
    expect(localStorage.getItem('zzz_disc_0')).toBeNull()
    expect(localStorage.getItem('zzz_wengine_0')).toBeNull()
    expect(localStorage.getItem('zzz_character_FutureAgent')).toBeNull()
    expect(cleared.skippedUnknown).toEqual({
      discs: 0,
      wengines: 0,
      characters: 0,
    })
  })
})

describe('uploading unknown discs', () => {
  it.each([
    ['set', { setKey: 'NewSet' }, { field: 'setKey', value: 'NewSet' }],
    ['slot', { slotKey: '7' }, { field: 'slotKey', value: '7' }],
    ['numeric slot', { slotKey: 5 }, { field: 'slotKey', value: '5' }],
    ['rarity', { rarity: 'SS' }, { field: 'rarity', value: 'SS' }],
    [
      'main stat',
      { mainStatKey: 'luck_' },
      { field: 'mainStatKey', value: 'luck_' },
    ],
    [
      'main stat for the slot',
      { mainStatKey: 'crit_dmg_' },
      { field: 'mainStatSlot', value: 'crit_dmg_', slotKey: '5' },
    ],
    ['missing set', { setKey: undefined }, { field: 'setKey' }],
    ['missing slot', { slotKey: undefined }, { field: 'slotKey' }],
    ['missing rarity', { rarity: undefined }, { field: 'rarity' }],
    ['missing main stat', { mainStatKey: '' }, { field: 'mainStatKey' }],
    [
      'substat',
      {
        substats: [
          { key: 'crit_', upgrades: 2 },
          { key: 'shear_', upgrades: 1 },
        ],
      },
      { field: 'substatKey', value: 'shear_' },
    ],
    [
      'missing substat key',
      { substats: [{ upgrades: 1 }] },
      { field: 'substatKey' },
    ],
    [
      'unreadable substat entry',
      { substats: [{ key: 'crit_', upgrades: 2 }, null] },
      { field: 'substats' },
    ],
    ['non-array substats', { substats: 'bad' }, { field: 'substats' }],
  ])(
    'rejects a disc with an unknown %s, names it and stores its neighbors',
    (_, change, reason) => {
      const db = newDatabase()
      const file = upload({
        discs: [
          disc,
          { ...disc, ...change },
          { ...disc, setKey: 'PufferElectro' },
        ],
      })
      const { importedDatabase, importResult } = previewZOOD(
        db,
        file,
        false,
        false
      )
      expect(importResult.discs.import).toBe(3)
      expect(importResult.discs.invalid).toEqual([file.discs[1]])
      expect(importResult.discs.invalidReasons).toEqual([[reason]])
      expect(importZOOD(db, file, false, false)).toEqual(importResult)
      for (const { discs } of [importedDatabase, db])
        expect(discs.values.map(({ setKey }) => setKey)).toEqual([
          'SwingJazz',
          'PufferElectro',
        ])
    }
  )

  it('names every unknown value of a disc, and other reasons for a rejection', () => {
    const { discs } = previewZOOD(
      newDatabase(),
      upload({
        discs: [
          { ...disc, setKey: 'NewSet', rarity: { rank: 'X' } },
          { ...disc, substats: [{ key: 'pen_', upgrades: 1 }], slotKey: '9' },
          {
            ...disc,
            mainStatKey: 'hp_',
            substats: [{ key: 'hp_', upgrades: 1 }],
            slotKey: '9',
          },
          {
            ...disc,
            substats: [
              { key: 'shear_', upgrades: 1 },
              { key: 'madeUpStat', upgrades: 2 },
            ],
          },
          null,
          {
            ...disc,
            mainStatKey: 'hp_',
            substats: [{ key: 'hp_', upgrades: 1 }],
          },
        ],
      }),
      false,
      false
    ).importResult
    expect(discs.invalidReasons).toEqual([
      [
        { field: 'setKey', value: 'NewSet' },
        { field: 'rarity', value: '{"rank":"X"}' },
      ],
      [
        { field: 'slotKey', value: '9' },
        { field: 'substatKey', value: 'pen_' },
      ],
      [{ field: 'slotKey', value: '9' }],
      [
        { field: 'substatKey', value: 'shear_' },
        { field: 'substatKey', value: 'madeUpStat' },
      ],
      [{ field: 'row' }],
      [{ field: 'mainStatSubstat', value: 'hp_' }],
    ])
  })

  it('imports a disc with empty placeholder substat slots without rejecting it', () => {
    const db = newDatabase()
    const { discs } = importZOOD(
      db,
      upload({
        discs: [
          {
            ...disc,
            substats: [
              { key: 'crit_', upgrades: 2 },
              { key: '', upgrades: 0 },
              { key: '', upgrades: 1 },
            ],
          },
        ],
      }),
      false,
      false
    )
    expect(discs.invalid).toEqual([])
    expect(db.discs.values).toEqual([{ ...disc, id: 'zzz_disc_0' }])
  })

  it('imports a disc without optional values using their defaults', () => {
    const { setKey, slotKey, rarity, mainStatKey } = disc
    const db = newDatabase()
    importZOOD(
      db,
      upload({ discs: [{ setKey, slotKey, rarity, mainStatKey }] }),
      false,
      false
    )
    expect(db.discs.values).toEqual([
      { ...disc, level: 0, substats: [], id: 'zzz_disc_0' },
    ])
  })

  it.each([false, true])(
    'takes a disc with an unknown owner off its wearer (next to a known owner: %s)',
    (known) => {
      const db = newDatabase()
      const id = db.discs.new({ ...disc, location: 'Anby' } as IDisc)
      const discs = [{ ...disc, location: 'NewAgent' }]
      if (known)
        discs.push({
          ...disc,
          slotKey: '6',
          mainStatKey: 'impact_',
          location: 'Nicole',
        })
      const { importResult } = previewZOOD(db, upload({ discs }), false, false)
      expect(importResult.discs.invalid).toEqual([])
      importZOOD(db, upload({ discs }), false, false)
      expect(db.discs.get(id)?.location).toBe('')
      expect(db.chars.get('Anby')?.equippedDiscs['5']).toBe('')
      expect(db.chars.keys).toEqual(known ? ['Anby', 'Nicole'] : ['Anby'])
    }
  )

  it('checks a file in an old format after its Agents are renamed', () => {
    const db = newDatabase()
    const file = upload({
      dbVersion: 1,
      characters: [
        { id: 'QingYi', key: 'QingYi', level: 50 },
        { id: 'Astra', key: 'Astra', level: 40 },
      ],
      wengines: [{ id: 'zzz_wengine_0', key: 'SteamOven', location: 'QingYi' }],
      discs: [{ ...disc, location: 'Astra' }],
    })
    const { discs, characters } = importZOOD(db, file, false, false)
    expect(discs.invalid).toEqual([])
    expect(characters.invalid).toEqual([])
    expect(db.chars.get('Qingyi')?.level).toBe(50)
    expect(db.chars.get('AstraYao')?.level).toBe(40)
    expect(db.discs.values[0].location).toBe('AstraYao')
    expect(db.wengines.get('zzz_wengine_0')?.location).toBe('Qingyi')
  })

  it('imports the rest of a file in an old format that has unreadable entries', () => {
    const db = newDatabase()
    const file = upload({
      dbVersion: 1,
      characters: [null, { id: 'QingYi', key: 'QingYi', level: 50 }],
      wengines: [
        null,
        { id: 'zzz_wengine_0', key: 'SteamOven', location: 'QingYi' },
      ],
      discs: [null, { ...disc, location: 'QingYi' }],
    })
    const { discs, characters, wengines } = importZOOD(db, file, false, false)
    for (const { invalidReasons } of [discs, characters, wengines])
      expect(invalidReasons).toEqual([[{ field: 'row' }]])
    expect(db.chars.get('Qingyi')?.level).toBe(50)
    expect(db.discs.values[0].location).toBe('Qingyi')
    expect(db.wengines.get('zzz_wengine_0')?.location).toBe('Qingyi')
  })

  it('removes a stored disc whose only match was rejected, unless every disc was', () => {
    const db = newDatabase()
    const kept = db.discs.new(disc as IDisc)
    const lost = db.discs.new({ ...disc, setKey: 'PufferElectro' } as IDisc)
    const rejected = { ...disc, setKey: 'NewSet', id: lost }
    const some = previewZOOD(
      db,
      upload({ discs: [disc, rejected] }),
      false,
      false
    )
    expect(some.importResult.discs.remove).toMatchObject([{ id: lost }])
    expect(some.importedDatabase.discs.keys).toEqual([kept])
    const none = previewZOOD(db, upload({ discs: [rejected] }), false, false)
    expect(none.importResult.discs.remove).toEqual([])
    expect(none.importResult.discs.invalid).toHaveLength(1)
    expect(none.importedDatabase.discs.keys).toEqual([kept, lost])
  })
})

describe('uploading unknown Agents and W-Engines', () => {
  it('leaves them out, names them and imports the known ones', () => {
    const db = newDatabase()
    const existing = db.wengines.new(initialWengine('SteamOven'))
    const file = upload({
      characters: [
        { id: 'NewAgent', key: 'NewAgent', level: 60 },
        { id: 'Anby', key: 'Anby', level: 42 },
        null,
      ],
      wengines: [
        { id: 'zzz_wengine_1', key: 'SteamOven', level: 30 },
        { id: 'new', key: 'NewEngine', level: 60 },
        // Without its key this must not count as an edit of the stored one.
        { id: existing, level: 1 },
        { key: 'Another', level: 60 },
      ],
    })
    const { importedDatabase, importResult } = previewZOOD(
      db,
      file,
      true,
      false
    )
    expect(importResult.characters.invalid).toEqual([file.characters[0], null])
    expect(importResult.characters.invalidReasons).toEqual([
      [{ field: 'characterKey', value: 'NewAgent' }],
      [{ field: 'row' }],
    ])
    expect(importResult.wengines.invalid).toEqual(file.wengines.slice(1))
    expect(importResult.wengines.invalidReasons).toEqual([
      [{ field: 'wengineKey', value: 'NewEngine' }],
      [{ field: 'wengineKey' }],
      [{ field: 'wengineKey', value: 'Another' }],
    ])
    expect(importZOOD(db, file, true, false)).toEqual(importResult)
    for (const { chars, wengines } of [importedDatabase, db]) {
      expect(chars.keys).toEqual(['Anby'])
      expect(chars.get('Anby')?.level).toBe(42)
      expect(wengines.keys).toEqual([existing, 'zzz_wengine_1'])
      expect(wengines.get(existing)?.level).toBe(60)
      expect(wengines.get('zzz_wengine_1')?.level).toBe(30)
    }
  })
})

describe('saved results in an upload with unknown gear', () => {
  const fileList = 'zzz_generatedBuildList_file'
  function file(discs: object[], source?: string) {
    return upload(
      {
        discs,
        wengines: [
          { id: 'zzz_wengine_0', key: 'NewEngine', level: 60 },
          { id: 'zzz_wengine_1', key: 'SteamOven', level: 60 },
        ],
        ...squadWithResults({
          id: fileList,
          buildDate: 1,
          builds: ['zzz_wengine_0', 'zzz_wengine_1'].map((wengineId) => ({
            value: 1,
            wengineId,
            discIds: { 5: 'zzz_disc_0', 6: 'zzz_disc_1' },
          })),
        }),
      },
      source
    )
  }
  const rejected = { ...disc, id: 'zzz_disc_0', setKey: 'NewSet' }
  const known = {
    ...disc,
    id: 'zzz_disc_1',
    slotKey: '6',
    mainStatKey: 'impact_',
  }

  it.each([false, true])(
    'leaves their places empty although other gear has the same ID (Delete items not in import: %s)',
    (remove) => {
      const db = newDatabase()
      const discId = db.discs.new(disc as IDisc)
      const wengineId = db.wengines.new(initialWengine('TheVault'))
      expect([discId, wengineId]).toEqual(['zzz_disc_0', 'zzz_wengine_0'])
      const local = db.generatedBuildList.new({
        buildDate: 1,
        builds: [{ value: 2, wengineId, discIds: { 5: discId } as DiscIds }],
      })
      const { importedDatabase } = previewZOOD(
        db,
        file([rejected, known]),
        !remove,
        false
      )
      const lists = importedDatabase.generatedBuildList
      expect(lists.get(fileList)?.builds).toEqual([
        { value: 1, discIds: { 6: 'zzz_disc_1' } },
        {
          value: 1,
          wengineId: 'zzz_wengine_1',
          discIds: { 6: 'zzz_disc_1' },
        },
      ])
      // The player's own results still mean the player's own gear.
      expect(lists.get(local)?.builds).toEqual([
        remove
          ? { value: 2, discIds: {} }
          : { value: 2, wengineId, discIds: { 5: discId } },
      ])
    }
  )

  it('leaves the place empty when another disc of the file gets the free ID', () => {
    const db = newDatabase()
    // Without an ID of its own, this disc is stored as zzz_disc_0.
    importZOOD(db, file([rejected, disc]), false, false)
    expect(db.discs.keys).toEqual(['zzz_disc_0'])
    expect(db.generatedBuildList.get(fileList)?.builds[0].discIds).toEqual({})
  })

  it('leaves the place empty for a scanner file, whose own IDs are not used', () => {
    const db = newDatabase()
    db.discs.new(disc as IDisc)
    importZOOD(db, file([rejected], 'Scanner'), true, false)
    expect(db.generatedBuildList.get(fileList)?.builds[0].discIds).toEqual({})
  })

  it('leaves the place empty when a disc is rejected for an unknown substat', () => {
    const db = newDatabase()
    const badSubstat = {
      ...disc,
      id: 'zzz_disc_0',
      substats: [{ key: 'shear_', upgrades: 1 }],
    }
    const result = importZOOD(db, file([badSubstat, known]), false, false)
    expect(result.rejectedIds.discs.has('zzz_disc_0')).toBe(true)
    expect(db.generatedBuildList.get(fileList)?.builds[0].discIds).toEqual({
      6: 'zzz_disc_1',
    })
  })
})
