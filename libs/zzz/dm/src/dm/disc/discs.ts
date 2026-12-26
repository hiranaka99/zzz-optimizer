import { nameToKey, objFilter, objMap } from '@genshin-optimizer/common/util'
import { PROJROOT_PATH } from '../../consts'
import { cached, readHakushinJSON } from '../../util'

export const getDiscsJsonData = cached(
  () =>
    JSON.parse(readHakushinJSON('equipment.json')) as Record<
      string,
      { EN: { name: string } }
    >
)

export const getDiscIndexFiles = cached(() => {
  const discsJsonData = getDiscsJsonData()
  const discNames = Object.fromEntries(
    Object.values(discsJsonData).map(({ EN: { name } }) => [
      nameToKey(name),
      name,
    ])
  )

  const discIdMap = objFilter(
    objMap(discsJsonData, ({ EN: { name } }) => nameToKey(name)),
    (key) => !!key && !key.startsWith('EquipmentSuit')
  )
  return {
    [`${PROJROOT_PATH}/src/dm/disc/discNames.json`]: discNames,
    [`${PROJROOT_PATH}/src/dm/disc/discIdMap.json`]: discIdMap,
    [`${PROJROOT_PATH}/src/dm/disc/discKeys.json`]:
      Object.values(discIdMap).sort(),
  }
})
