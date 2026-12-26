import * as HailstormShrine from '@genshin-optimizer/zzz/formula/meta/wengine/HailstormShrine'
import dm from '@genshin-optimizer/zzz/stats/wengine/HailstormShrine'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'HailstormShrine'
const [, ch] = trans('wengine', key)
const cond = HailstormShrine.conditionals
const buff = HailstormShrine.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_crit_dmg_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.exSpecialOrAnomaly,
      fields: [fieldForBuff(buff.ice_dmg_), durationField(dm.duration)],
    },
  },
])
