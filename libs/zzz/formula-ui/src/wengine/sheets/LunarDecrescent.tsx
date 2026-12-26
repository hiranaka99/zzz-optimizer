import * as LunarDecrescent from '@genshin-optimizer/zzz/formula/meta/wengine/LunarDecrescent'
import dm from '@genshin-optimizer/zzz/stats/wengine/LunarDecrescent'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'LunarDecrescent'
const [, ch] = trans('wengine', key)
const cond = LunarDecrescent.conditionals
const buff = LunarDecrescent.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.chainOrUltUsed,
      fields: [fieldForBuff(buff.common_dmg_), durationField(dm.duration)],
    },
  },
])
