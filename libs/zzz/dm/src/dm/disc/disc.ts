import { allDiscSetKeys, type DiscSetKey } from '@genshin-optimizer/zzz/consts'
import { cached, readHakushinJSON, readIdMap } from '../../util'

type DiscRawData = {
  id: number
  Name: string
  Desc2: string
  Desc4: string
  Icon: string
}
export type DiscData = {
  name: string
  desc2: string
  desc4: string
  icon: string
}

export const getDiscIds = cached(() =>
  readIdMap('equipment.json', allDiscSetKeys, (key) =>
    key.startsWith('EquipmentSuit')
  )
)

export const getDiscsDetailedJSONData = cached(
  () =>
    Object.fromEntries(
      Array.from(getDiscIds().supported, ([id, name]) => {
        const raw = JSON.parse(
          readHakushinJSON(`equipment/${id}.json`)
        ) as DiscRawData
        const data: DiscData = {
          name: raw.Name,
          desc2: raw.Desc2,
          desc4: raw.Desc4,
          icon: raw.Icon,
        }
        return [name, data] as const
      })
    ) as Record<DiscSetKey, DiscData>
)
