import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '../Database'
import { initialWengine } from './WengineDataManager'

describe('GeneratedBuildListDataManager', () => {
  let database: ZzzDatabase
  let generatedBuildList: ZzzDatabase['generatedBuildList']

  beforeEach(() => {
    const dbStorage = createTestSandboxStorage()
    database = new ZzzDatabase(1, dbStorage)
    generatedBuildList = database.generatedBuildList
  })

  function createValidDiscIds() {
    return objKeyMap(allDiscSlotKeys, (slotKey) => {
      return database.discs.new({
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
    })
  }

  it.each(['disc', 'W-Engine'])(
    'keeps a deleted %s missing when an identical replacement reuses the ID before reload',
    (removed) => {
      const discIds = createValidDiscIds()
      const disc = database.discs.getStorage(discIds[6])
      const engine = initialWengine('SteamOven')
      const wengineId = database.wengines.new(engine)
      const id = generatedBuildList.new({
        builds: [{ value: 100, wengineId, discIds }],
        buildDate: 12345,
      })
      if (removed === 'disc') {
        database.discs.remove(discIds[6])
        expect(database.discs.new(disc)).toBe(discIds[6])
      } else {
        database.wengines.remove(wengineId)
        expect(database.wengines.new(engine)).toBe(wengineId)
      }
      for (const db of [database, new ZzzDatabase(1, database.storage)]) {
        const build = db.generatedBuildList.get(id)!.builds[0]
        expect(build.value).toBe(100)
        expect(build.discIds[6]).toBe(
          removed === 'disc' ? undefined : discIds[6]
        )
        expect(build.wengineId).toBe(
          removed === 'W-Engine' ? undefined : wengineId
        )
      }
    }
  )

  it('keeps what a search assumed, and drops only the parts it cannot read', () => {
    const list = {
      builds: [],
      buildDate: 12345,
      critMode: 'crit',
      conditionals: [
        {
          sheet: 'AstralVoice',
          condKey: 'astral',
          src: 'Anby',
          dst: null,
          condValue: 1,
        },
      ],
      bangboo: { key: 'Snap', on: true },
      partial: true,
    }
    expect(generatedBuildList['validate'](list)).toEqual(list)
    expect(
      generatedBuildList['validate']({
        ...list,
        critMode: 'other',
        conditionals: 1,
        bangboo: { key: 'Unknown', on: true },
        partial: 'yes',
      })
    ).toEqual({ builds: [], buildDate: 12345 })
  })

  it('loses only the results that it can’t read', () => {
    const build = { value: 100, discIds: createValidDiscIds() }
    const id = 'zzz_generatedBuildList_0'
    database.storage.set(id, {
      builds: [{ ...build, value: 'high' }, build, null],
      buildDate: 12345,
    })
    for (let load = 0; load < 2; load++) {
      const { generatedBuildList } = new ZzzDatabase(1, database.storage)
      expect(generatedBuildList.get(id)?.builds).toEqual([build])
    }
  })

  it.each([
    ['results', {}],
    ['a saved build', { agent: 'Anby', name: 'Mine', savedDate: 12345 }],
  ])(
    'leaves only the place empty whose gear ID it can’t read in %s',
    (_name, fields) => {
      const discIds = createValidDiscIds()
      const id = 'zzz_generatedBuildList_0'
      database.storage.set(id, {
        ...fields,
        builds: [{ value: 0, wengineId: 7, discIds: { ...discIds, 4: null } }],
        buildDate: 12345,
      })
      const { generatedBuildList } = new ZzzDatabase(1, database.storage)
      const [build] = generatedBuildList.get(id)!.builds
      expect(build.wengineId).toBeUndefined()
      expect(build.discIds).toEqual({ ...discIds, 4: undefined })
    }
  )

  it('should remove invalid wengineId', () => {
    const discIds = createValidDiscIds()
    const invalid = {
      builds: [{ value: 100, wengineId: 'INVALID_ID', discIds }],
      buildDate: 12345,
    }
    const result = generatedBuildList['validate'](invalid)
    expect(result?.builds[0]?.wengineId).toBeUndefined()
  })

  it('should filter invalid disc IDs from discIds', () => {
    const validDiscId = database.discs.new({
      setKey: 'FangedMetal',
      rarity: 'S',
      level: 0,
      slotKey: '1',
      mainStatKey: 'hp',
      substats: [],
      location: '',
      lock: false,
      trash: false,
    })

    const discIds = {
      '1': validDiscId,
      '2': 'INVALID_ID',
      '3': 'INVALID_ID',
      '4': 'INVALID_ID',
      '5': 'INVALID_ID',
      '6': 'INVALID_ID',
    }

    const invalid = {
      builds: [{ value: 100, discIds }],
      buildDate: 12345,
    }
    const result = generatedBuildList['validate'](invalid)
    expect(result?.builds[0]?.discIds['1']).toBe(validDiscId)
    expect(result?.builds[0]?.discIds['2']).toBeUndefined()
  })
})
