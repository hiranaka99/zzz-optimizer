import { createTestDBStorage } from '@genshin-optimizer/common/database'
import { allWengineKeys } from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '../Database'
import { initialWengine } from './WengineDataManager'

describe('WengineDataManager', () => {
  let database: ZzzDatabase
  let wengines: ZzzDatabase['wengines']

  beforeEach(() => {
    const dbStorage = createTestDBStorage('zzz')
    database = new ZzzDatabase(1, dbStorage)
    wengines = database.wengines
  })

  it('prefers the requested location among duplicate and upgrade candidates', () => {
    const copy = initialWengine(allWengineKeys[0])
    wengines.set('equipped', { ...copy, location: 'Nicole' })
    wengines.set('first', copy)
    wengines.set('last', copy)
    wengines.set('lowerEquipped', { ...copy, location: 'Anby', level: 50 })
    wengines.set('lower', { ...copy, level: 50 })
    const { duplicated, upgraded } = wengines.findDups(copy)
    expect(duplicated.map((item) => item.id)).toEqual([
      'last',
      'first',
      'equipped',
    ])
    expect(upgraded.map((item) => item.id)).toEqual(['lower', 'lowerEquipped'])
  })

  it('should validate level/modification co-validation', () => {
    const valid = {
      key: allWengineKeys[0],
      level: 50,
      modification: 3,
      phase: 2,
      location: '',
      lock: false,
    }
    const result = wengines['validate'](valid)
    expect(result?.modification).toBe(4)
  })
})
