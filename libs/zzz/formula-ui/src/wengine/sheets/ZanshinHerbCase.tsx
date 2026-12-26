import * as ZanshinHerbCase from '@genshin-optimizer/zzz/formula/meta/wengine/ZanshinHerbCase'
import dm from '@genshin-optimizer/zzz/stats/wengine/ZanshinHerbCase'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'ZanshinHerbCase'
const [, ch] = trans('wengine', key)
const cond = ZanshinHerbCase.conditionals
const buff = ZanshinHerbCase.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [
      fieldForBuff(buff.passive_crit_),
      fieldForBuff(buff.passive_electric_dmg_),
    ],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.apply_anom_stun,
      fields: [fieldForBuff(buff.cond_crit_), durationField(dm.duration)],
    },
  },
])
