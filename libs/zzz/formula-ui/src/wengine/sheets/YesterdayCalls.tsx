import * as YesterdayCalls from '@genshin-optimizer/zzz/formula/meta/wengine/YesterdayCalls'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'YesterdayCalls'
const [, ch] = trans('wengine', key)
const cond = YesterdayCalls.conditionals
const buff = YesterdayCalls.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond1'),
      metadata: cond.offField,
      fields: [fieldForBuff(buff.cond_enerRegen)],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond2'),
      metadata: cond.physExSpecialUsed,
      fields: [
        fieldForBuff(buff.cond_dazeInc_),
        fieldForBuff(buff.cond_crit_dmg_),
      ],
    },
  },
])
