import * as TusksOfFury from '@genshin-optimizer/zzz/formula/meta/wengine/TusksOfFury'
import dm from '@genshin-optimizer/zzz/stats/wengine/TusksOfFury'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'TusksOfFury'
const [, ch] = trans('wengine', key)
const cond = TusksOfFury.conditionals
const buff = TusksOfFury.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_shield_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.interrupt_perfdodge,
      fields: [
        fieldForBuff(buff.cond_dmg_),
        fieldForBuff(buff.daze_),
        durationField(dm.duration),
      ],
    },
  },
])
