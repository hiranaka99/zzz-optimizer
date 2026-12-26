import * as RoaringRide from '@genshin-optimizer/zzz/formula/meta/wengine/RoaringRide'
import dm from '@genshin-optimizer/zzz/stats/wengine/RoaringRide'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'RoaringRide'
const [, ch] = trans('wengine', key)
const cond = RoaringRide.conditionals
const buff = RoaringRide.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond_atk_'),
      metadata: cond.atk_,
      fields: [fieldForBuff(buff.atk_), durationField(dm.duration)],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond_anomProf'),
      metadata: cond.anomProf,
      fields: [fieldForBuff(buff.anomProf), durationField(dm.duration)],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond_anomBuildup_'),
      metadata: cond.anomBuildup_,
      fields: [fieldForBuff(buff.anomBuildup_), durationField(dm.duration)],
    },
  },
])
