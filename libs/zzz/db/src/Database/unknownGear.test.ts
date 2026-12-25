import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import type { IDisc } from '@genshin-optimizer/zzz/zood'
import type { DiscIds } from '../Interfaces'
import { ZzzDatabase } from './Database'
import { importZOOD, previewZOOD } from './upload'
import { initialWengine } from './DataManagers/WengineDataManager'
import { currentDBVersion } from './migrate'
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
  it('still replaces unknown disc values and drops unknown Agents and W-Engines', () => {
    const storage = createTestSandboxStorage()
    storage.setDBVersion(currentDBVersion)
    const rows = [
      { ...disc, setKey: 'NewSet' },
      { ...disc, slotKey: '7' },
      { ...disc, rarity: 'SS' },
      { ...disc, mainStatKey: 'luck_' },
      { ...disc, mainStatKey: 'crit_dmg_' },
      { ...disc, location: 'NewAgent' },
      { rarity: 'A' },
    ]
    rows.forEach((row, i) => storage.set(`zzz_disc_${i}`, row))
    storage.set('zzz_character_NewAgent', { key: 'NewAgent', level: 60 })
    storage.set('zzz_character_Anby', { key: 'Anby', level: 60 })
    storage.set('zzz_wengine_0', { key: 'NewEngine', level: 60 })
    storage.set('zzz_wengine_1', { key: 'SteamOven', level: 60 })

    const db = new ZzzDatabase(1, storage)
    const stored = [
      { ...disc, setKey: 'AstralVoice' },
      { ...disc, slotKey: '1', mainStatKey: 'hp' },
      disc,
      { ...disc, mainStatKey: 'hp_' },
      { ...disc, mainStatKey: 'hp_' },
      disc,
      {
        setKey: 'AstralVoice',
        rarity: 'A',
        level: 0,
        slotKey: '1',
        mainStatKey: 'hp',
        substats: [],
        location: '',
        lock: false,
        trash: false,
      },
    ]
    expect(db.discs.values).toEqual(
      stored.map((row, i) => ({ ...row, id: `zzz_disc_${i}` }))
    )
    expect(stored.map((_, i) => storage.get(`zzz_disc_${i}`))).toEqual(stored)
    expect(db.chars.keys).toEqual(['Anby'])
    expect(db.wengines.keys).toEqual(['zzz_wengine_1'])
    expect(storage.getString('zzz_character_NewAgent')).toBeUndefined()
    expect(storage.getString('zzz_wengine_0')).toBeUndefined()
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
