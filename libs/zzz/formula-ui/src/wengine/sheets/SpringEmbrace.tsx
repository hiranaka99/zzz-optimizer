import * as SpringEmbrace from '@genshin-optimizer/zzz/formula/meta/wengine/SpringEmbrace'
import dm from '@genshin-optimizer/zzz/stats/wengine/SpringEmbrace'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'SpringEmbrace'
const [, ch] = trans('wengine', key)
const cond = SpringEmbrace.conditionals
const buff = SpringEmbrace.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_dmg_red_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.when_attacked,
      fields: [
        fieldForBuff(buff.cond_enerGenRate_),
        durationField(dm.duration),
      ],
    },
  },
])
