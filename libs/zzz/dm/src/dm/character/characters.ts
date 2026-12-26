import { nameToKey, objFilter, objMap } from '@genshin-optimizer/common/util'
import { PROJROOT_PATH } from '../../consts'
import { cached, readHakushinJSON } from '../../util'

export const getCharactersJsonData = cached(
  () =>
    JSON.parse(readHakushinJSON('character.json')) as Record<
      string,
      { EN: string }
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
