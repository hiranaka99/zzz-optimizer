import * as DemaraBatteryMarkII from '@genshin-optimizer/zzz/formula/meta/wengine/DemaraBatteryMarkII'
import dm from '@genshin-optimizer/zzz/stats/wengine/DemaraBatteryMarkII'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'DemaraBatteryMarkII'
const [, ch] = trans('wengine', key)
const cond = DemaraBatteryMarkII.conditionals
const buff = DemaraBatteryMarkII.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_electric_dmg_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.dodgeCounterOrAssistHit,
      fields: [fieldForBuff(buff.enerGenRate_), durationField(dm.duration)],
    },
  },
])
