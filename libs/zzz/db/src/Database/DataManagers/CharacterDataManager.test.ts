import { createTestDBStorage } from '@genshin-optimizer/common/database'
import {
  allCharacterKeys,
  coreByLevel,
  skillByLevel,
} from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '../Database'

describe('CharacterDataManager', () => {
  let database: ZzzDatabase
  let chars: ZzzDatabase['chars']

  beforeEach(() => {
    const dbStorage = createTestDBStorage('zzz')
    database = new ZzzDatabase(1, dbStorage)
    chars = database.chars
  })

  const character = {
    key: allCharacterKeys[0],
    level: 50,
    promotion: 4,
    core: 3,
    mindscape: 2,
    dodge: 5,
    basic: 5,
    chain: 5,
    special: 5,
    assist: 5,
  }

  it('should validate level/promotion co-validation', () => {
    const result = chars.validate({ ...character, promotion: 3 })
    expect(result?.promotion).toBe(4)
  })

  it('should clamp skill levels to level-based limits', () => {
    const maxSkill = skillByLevel(character.level)
    const result = chars.validate({
      ...character,
      dodge: maxSkill + 5,
      basic: maxSkill + 5,
      chain: maxSkill + 5,
      special: maxSkill + 5,
      assist: maxSkill + 5,
    })
    expect(result?.dodge).toBe(maxSkill)
    expect(result?.basic).toBe(maxSkill)
  })

  it('should clamp core to level-based limits', () => {
    const maxCore = coreByLevel(character.level)
    const result = chars.validate({ ...character, core: maxCore + 5 })
    expect(result?.core).toBe(maxCore)
  })
})
