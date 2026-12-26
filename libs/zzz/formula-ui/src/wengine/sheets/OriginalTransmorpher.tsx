import * as OriginalTransmorpher from '@genshin-optimizer/zzz/formula/meta/wengine/OriginalTransmorpher'
import dm from '@genshin-optimizer/zzz/stats/wengine/OriginalTransmorpher'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'OriginalTransmorpher'
const [, ch] = trans('wengine', key)
const cond = OriginalTransmorpher.conditionals
const buff = OriginalTransmorpher.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_hp_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.equipperHit,
      fields: [fieldForBuff(buff.impact_), durationField(dm.duration)],
    },
  },
])
