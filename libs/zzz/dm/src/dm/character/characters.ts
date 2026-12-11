import { nameToKey, objFilter, objMap } from '@genshin-optimizer/common/util'
import { PROJROOT_PATH } from '../../consts'
import { readHakushinJSON } from '../../util'

const charctersJsonData = JSON.parse(
  readHakushinJSON('character.json')
) as Record<
  string,
  {
    code: string // Internal code name probably
    rank: number // => CharacterRarityKey
    type: number // => SpecialtyKey
    hit: number // =>AttackTypeKey
    EN: string // Actual EN name
  }
>

const characterIdMap = objFilter(
  objMap(charctersJsonData, ({ EN }) => nameToKey(EN)),
  (key) => !!key && !['Belle', 'Wise'].includes(key)
)

export const characterIndexFiles = {
  [`${PROJROOT_PATH}/src/dm/character/characterIdMap.json`]: characterIdMap,
  [`${PROJROOT_PATH}/src/dm/character/characterKeys.json`]:
    Object.values(characterIdMap).sort(),
}

export { charctersJsonData }
