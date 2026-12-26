import * as DrillRigRedAxis from '@genshin-optimizer/zzz/formula/meta/wengine/DrillRigRedAxis'
import dm from '@genshin-optimizer/zzz/stats/wengine/DrillRigRedAxis'
import { cooldownField, durationField, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'DrillRigRedAxis'
const [, ch] = trans('wengine', key)
const cond = DrillRigRedAxis.conditionals
const buff = DrillRigRedAxis.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.exSpecialOrChainUsed,
      fields: [
        {
          title: ch('basic_dash_electric_dmg_'),
          fieldRef: buff.basic_dash_electric_dmg_.tag,
        },
        durationField(dm.duration),
        cooldownField(dm.cooldown),
      ],
    },
  },
])
