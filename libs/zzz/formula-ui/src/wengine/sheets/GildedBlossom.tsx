import * as GildedBlossom from '@genshin-optimizer/zzz/formula/meta/wengine/GildedBlossom'
import { fieldForBuff } from '../../util'
import { wengineSheet } from '../components'

const key = 'GildedBlossom'
const buff = GildedBlossom.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [
      fieldForBuff(buff.passive_atk_),
      fieldForBuff(buff.passive_exSpecial_dmg_),
    ],
  },
])
