import { isPercentStat } from '@genshin-optimizer/common/util'
import {
  allWengineKeys,
  type SpecialtyKey,
  type WengineKey,
  type WengineRarityKey,
} from '@genshin-optimizer/zzz/consts'
import { cached, readHakushinJSON, readIdMap } from '../../util'
import { specialtyMap } from '../character/consts'
import { baseStatMap, subStatMap, wengineRarityMap } from './consts'

const SCALING = 10000
type WengineRawData = {
  Rarity: number
  WeaponType: Record<string, string>
  Name: string
  Desc3: string
  Icon: string
  BaseProperty: {
    Name: 'Base ATK'
    Name2: 'Base ATK'
    Format: '{0:0.#}'
    Value: 40
  }
  RandProperty: {
    Name: 'ATK'
    Name2: 'Percent ATK'
    Format: '{0:0.#%}'
    Value: 1000
  }
  Talents: Record<'1' | '2' | '3' | '4' | '5', { Name: string; Desc: string }>
}
export type WengineData = {
  name: string
  rarity: WengineRarityKey
  type: SpecialtyKey
  base_statvalue: number
  base_statkey: (typeof baseStatMap)[keyof typeof baseStatMap]
  second_statkey: (typeof subStatMap)[keyof typeof subStatMap]
  second_statvalue: number
  icon: string
  desc3: string
  phase: PhaseData[]
}
type PhaseData = {
  name: string
  desc: string
}

export const getWengineIds = cached(() =>
  readIdMap('weapon.json', allWengineKeys, (key) =>
    key.startsWith('ItemWeapon')
  )
)

export const getWengineDetailedJSONData = cached(
  () =>
    Object.fromEntries(
      Array.from(getWengineIds().supported, ([id, name]) => {
        const raw = JSON.parse(
          readHakushinJSON(`weapon/${id}.json`)
        ) as WengineRawData
        const base_statkey = baseStatMap[raw.BaseProperty.Name]
        const second_statkey = subStatMap[raw.RandProperty.Name2]
        const data: WengineData = {
          name: raw.Name,
          rarity: wengineRarityMap[raw.Rarity],
          type: specialtyMap[Object.keys(raw.WeaponType)[0] as any],
          base_statkey: base_statkey,
          base_statvalue: raw.BaseProperty.Value,
          second_statkey,
          second_statvalue:
            raw.RandProperty.Value /
            (isPercentStat(second_statkey) ? SCALING : 1),
          icon: raw.Icon,
          desc3: raw.Desc3,
          phase: Object.values(raw.Talents).map(({ Name, Desc }) => ({
            name: Name,
            desc: Desc,
          })),
        }
        return [name, data] as const
      })
    ) as Record<WengineKey, WengineData>
)
