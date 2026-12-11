import { nameToKey, objFilter, objMap } from '@genshin-optimizer/common/util'
import { PROJROOT_PATH } from '../../consts'
import { readHakushinJSON } from '../../util'

const wenginesJsonData = JSON.parse(readHakushinJSON('weapon.json')) as Record<
  string,
  {
    EN: string
  }
>

const wengineIdMap = objFilter(
  objMap(wenginesJsonData, ({ EN }) => nameToKey(EN)),
  (key) => !!key && !key.startsWith('ItemWeapon')
)

export const wengineIndexFiles = {
  [`${PROJROOT_PATH}/src/dm/wengine/wengineIdMap.json`]: wengineIdMap,
  [`${PROJROOT_PATH}/src/dm/wengine/wengineKeys.json`]:
    Object.values(wengineIdMap).sort(),
}

export { wenginesJsonData }
