import * as BunnyBand from '@genshin-optimizer/zzz/formula/meta/wengine/BunnyBand'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'BunnyBand'
const [, ch] = trans('wengine', key)
const cond = BunnyBand.conditionals
const buff = BunnyBand.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_hp_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.wearerShielded,
      fields: [fieldForBuff(buff.atk_)],
    },
  },
])
