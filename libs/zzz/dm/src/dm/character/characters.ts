import { nameToKey, objFilter, objMap } from '@genshin-optimizer/common/util'
import { PROJROOT_PATH } from '../../consts'
import { cached, readHakushinJSON } from '../../util'

export const getCharactersJsonData = cached(
  () =>
    JSON.parse(readHakushinJSON('character.json')) as Record<
      string,
      {
        code: string // Internal code name probably
        rank: number // => CharacterRarityKey
        type: number // => SpecialtyKey
        hit: number // =>AttackTypeKey
        EN: string // Actual EN name
      }
    >
)

export const getCharacterIndexFiles = cached(() => {
  const characterIdMap = objFilter(
    objMap(getCharactersJsonData(), ({ EN }) => nameToKey(EN)),
    (key) => !!key && !['Belle', 'Wise'].includes(key)
  )

  return {
    [`${PROJROOT_PATH}/src/dm/character/characterIdMap.json`]: characterIdMap,
    [`${PROJROOT_PATH}/src/dm/character/characterKeys.json`]:
      Object.values(characterIdMap).sort(),
  }
})
