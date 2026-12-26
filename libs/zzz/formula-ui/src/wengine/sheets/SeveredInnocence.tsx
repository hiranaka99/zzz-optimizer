import * as SeveredInnocence from '@genshin-optimizer/zzz/formula/meta/wengine/SeveredInnocence'
import dm from '@genshin-optimizer/zzz/stats/wengine/SeveredInnocence'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'SeveredInnocence'
const [, ch] = trans('wengine', key)
const cond = SeveredInnocence.conditionals
const buff = SeveredInnocence.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_crit_dmg_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.basicSpecialAftershockHit,
      fields: [
        fieldForBuff(buff.crit_dmg_),
        fieldForBuff(buff.electric_dmg_),
        durationField(dm.duration),
      ],
    },
  },
])
