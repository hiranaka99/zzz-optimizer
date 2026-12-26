import * as RiotSuppressorMarkVI from '@genshin-optimizer/zzz/formula/meta/wengine/RiotSuppressorMarkVI'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'RiotSuppressorMarkVI'
const [, ch] = trans('wengine', key)
const cond = RiotSuppressorMarkVI.conditionals
const buff = RiotSuppressorMarkVI.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_crit_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.charge,
      fields: [
        {
          title: ch('basic_dash_ether_dmg_'),
          fieldRef: buff.basic_dash_ether_dmg_.tag,
        },
      ],
    },
  },
])
