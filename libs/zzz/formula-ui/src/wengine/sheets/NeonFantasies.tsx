import * as NeonFantasies from '@genshin-optimizer/zzz/formula/meta/wengine/NeonFantasies'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'NeonFantasies'
const [, ch] = trans('wengine', key)
const cond = NeonFantasies.conditionals
const buff = NeonFantasies.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_anomProf)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.ether_exSpecial_basic,
      fields: [
        fieldForBuff(buff.cond_common_dmg_),
        fieldForBuff(buff.cond_anomProf),
      ],
    },
  },
])
