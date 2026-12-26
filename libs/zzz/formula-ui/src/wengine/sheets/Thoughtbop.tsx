import * as Thoughtbop from '@genshin-optimizer/zzz/formula/meta/wengine/Thoughtbop'
import { fieldForBuff, st, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'Thoughtbop'
const [, ch] = trans('wengine', key)
const cond = Thoughtbop.conditionals
const buff = Thoughtbop.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: st('offField'),
      metadata: cond.offField,
      fields: [fieldForBuff(buff.cond_enerRegen)],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('physExSpecialUsed'),
      metadata: cond.physExSpecialUsed,
      fields: [
        fieldForBuff(buff.team_common_dmg_),
        fieldForBuff(buff.team_atk_),
      ],
    },
  },
])
