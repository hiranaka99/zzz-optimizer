import { nameToKey, objFilter, objMap } from '@genshin-optimizer/common/util'
import { PROJROOT_PATH } from '../../consts'
import { cached, readHakushinJSON } from '../../util'

export const getWenginesJsonData = cached(
  () =>
    JSON.parse(readHakushinJSON('weapon.json')) as Record<
      string,
      {
        EN: string
      }
    >
)

export const getWengineIndexFiles = cached(() => {
  const wengineIdMap = objFilter(
    objMap(getWenginesJsonData(), ({ EN }) => nameToKey(EN)),
    (key) => !!key && !key.startsWith('ItemWeapon')
  )

  return {
    [`${PROJROOT_PATH}/src/dm/wengine/wengineIdMap.json`]: wengineIdMap,
    [`${PROJROOT_PATH}/src/dm/wengine/wengineKeys.json`]:
      Object.values(wengineIdMap).sort(),
  }
})
