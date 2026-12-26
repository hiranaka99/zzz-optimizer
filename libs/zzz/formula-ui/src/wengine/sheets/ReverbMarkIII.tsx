import * as ReverbMarkIII from '@genshin-optimizer/zzz/formula/meta/wengine/ReverbMarkIII'
import dm from '@genshin-optimizer/zzz/stats/wengine/ReverbMarkIII'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'ReverbMarkIII'
const [, ch] = trans('wengine', key)
const cond = ReverbMarkIII.conditionals
const buff = ReverbMarkIII.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.chainOrUltUsed,
      fields: [fieldForBuff(buff.atk_), durationField(dm.duration)],
    },
  },
])
