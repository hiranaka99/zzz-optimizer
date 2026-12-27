import { createTestDBStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '../Database'

describe('DisplayCharacterEntry', () => {
  let database: ZzzDatabase
  let displayChar: ZzzDatabase['displayCharacter']

  beforeEach(() => {
    const dbStorage = createTestDBStorage()
    database = new ZzzDatabase(1, dbStorage)
    displayChar = database.displayCharacter
  })

  it('should disallow "new" as sortType', () => {
    const result = displayChar.validate({ sortType: 'new' })
    expect(result?.sortType).toBe('level')
  })
})
