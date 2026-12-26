import * as PlumeOfRebirth from '@genshin-optimizer/zzz/formula/meta/wengine/PlumeOfRebirth'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'PlumeOfRebirth'
const [, ch] = trans('wengine', key)
const cond = PlumeOfRebirth.conditionals
const buff = PlumeOfRebirth.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_anomProf)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('anomalyCrit'),
      metadata: cond.anomalyCrit,
      fields: [fieldForBuff(buff.cond_fire_dmg_)],
    },
  },
])
