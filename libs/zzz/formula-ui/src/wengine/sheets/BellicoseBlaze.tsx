import * as BellicoseBlaze from '@genshin-optimizer/zzz/formula/meta/wengine/BellicoseBlaze'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'BellicoseBlaze'
const [, ch] = trans('wengine', key)
const cond = BellicoseBlaze.conditionals
const buff = BellicoseBlaze.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_crit_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.fire_aftershocks,
      fields: [fieldForBuff(buff.cond_fire_aftershock_defIgn_)],
    },
  },
])
