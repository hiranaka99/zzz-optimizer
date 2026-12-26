import * as DeepSeaVisitor from '@genshin-optimizer/zzz/formula/meta/wengine/DeepSeaVisitor'
import dm from '@genshin-optimizer/zzz/stats/wengine/DeepSeaVisitor'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'DeepSeaVisitor'
const [, ch] = trans('wengine', key)
const cond = DeepSeaVisitor.conditionals
const buff = DeepSeaVisitor.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_ice_dmg_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond1'),
      metadata: cond.basicHit,
      fields: [fieldForBuff(buff.crit_), durationField(dm.duration)],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond2'),
      metadata: cond.iceDashAtkHit,
      fields: [
        fieldForBuff(buff.extra_crit_),
        durationField(dm.extra_duration),
      ],
    },
  },
])
