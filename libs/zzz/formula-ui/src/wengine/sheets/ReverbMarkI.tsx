import * as ReverbMarkI from '@genshin-optimizer/zzz/formula/meta/wengine/ReverbMarkI'
import dm from '@genshin-optimizer/zzz/stats/wengine/ReverbMarkI'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'ReverbMarkI'
const [, ch] = trans('wengine', key)
const cond = ReverbMarkI.conditionals
const buff = ReverbMarkI.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.exSpecialUsed,
      fields: [fieldForBuff(buff.impact_), durationField(dm.duration)],
    },
  },
])
