import * as SharpenedStinger from '@genshin-optimizer/zzz/formula/meta/wengine/SharpenedStinger'
import dm from '@genshin-optimizer/zzz/stats/wengine/SharpenedStinger'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'SharpenedStinger'
const [, ch] = trans('wengine', key)
const cond = SharpenedStinger.conditionals
const buff = SharpenedStinger.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.predatoryInstinct,
      fields: [fieldForBuff(buff.physical_dmg_), durationField(dm.duration)],
    },
  },
  {
    type: 'fields',
    fields: [fieldForBuff(buff.anomBuildup_)],
  },
])
