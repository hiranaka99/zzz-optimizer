import * as Timeweaver from '@genshin-optimizer/zzz/formula/meta/wengine/Timeweaver'
import dm from '@genshin-optimizer/zzz/stats/wengine/Timeweaver'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'Timeweaver'
const [, ch] = trans('wengine', key)
const cond = Timeweaver.conditionals
const buff = Timeweaver.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [
      fieldForBuff(buff.passive_electric_anomBuildup_),
      fieldForBuff(buff.passive_disorder_dmg_),
    ],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.hit_anomaly,
      fields: [fieldForBuff(buff.cond_anomProf), durationField(dm.duration)],
    },
  },
])
