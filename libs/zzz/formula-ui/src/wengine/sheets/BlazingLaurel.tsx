import * as BlazingLaurel from '@genshin-optimizer/zzz/formula/meta/wengine/BlazingLaurel'
import dm from '@genshin-optimizer/zzz/stats/wengine/BlazingLaurel'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'BlazingLaurel'
const [, ch] = trans('wengine', key)
const cond = BlazingLaurel.conditionals
const buff = BlazingLaurel.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond1'),
      metadata: cond.quickOrPerfectAssistUsed,
      fields: [fieldForBuff(buff.impact_), durationField(dm.duration)],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond2'),
      metadata: cond.wilt,
      fields: [
        fieldForBuff(buff.crit_dmg_ice_),
        fieldForBuff(buff.crit_dmg_fire_),
        durationField(dm.wilt_duration),
      ],
    },
  },
])
