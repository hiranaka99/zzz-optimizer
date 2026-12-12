import { nameToKey, objFilter, objMap } from '@genshin-optimizer/common/util'
import { PROJROOT_PATH } from '../../consts'
import { cached, readHakushinJSON } from '../../util'

type discTrans = {
  name: string
  desc2: string
  desc4: string
}
export const getDiscsJsonData = cached(
  () =>
    JSON.parse(readHakushinJSON('equipment.json')) as Record<
      string,
      {
        icon: string
        EN: discTrans
        KO: discTrans
        CHS: discTrans
        JA: discTrans
      }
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
