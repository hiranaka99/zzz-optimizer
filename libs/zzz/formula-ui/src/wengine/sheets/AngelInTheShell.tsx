import * as AngelInTheShell from '@genshin-optimizer/zzz/formula/meta/wengine/AngelInTheShell'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'AngelInTheShell'
const [, ch] = trans('wengine', key)
const cond = AngelInTheShell.conditionals
const buff = AngelInTheShell.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_anomProf)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('onFieldOrSpecialUsed'),
      metadata: cond.onFieldOrSpecialUsed,
      fields: [
        {
          title: ch('cond_anomaly_disorder_dmg_'),
          fieldRef: buff.cond_anomaly_disorder_dmg_.tag,
        },
      ],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('enemyAnomaly'),
      metadata: cond.enemyAnomaly,
      fields: [fieldForBuff(buff.cond_common_dmg_)],
    },
  },
])
