import * as FrostfallSickle from '@genshin-optimizer/zzz/formula/meta/wengine/FrostfallSickle'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'FrostfallSickle'
const [, ch] = trans('wengine', key)
const cond = FrostfallSickle.conditionals
const buff = FrostfallSickle.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.specialUsed,
      fields: [
        fieldForBuff(buff.cond_ice_dmg_),
        fieldForBuff(buff.cond_abloom_buff_),
      ],
    },
  },
])
