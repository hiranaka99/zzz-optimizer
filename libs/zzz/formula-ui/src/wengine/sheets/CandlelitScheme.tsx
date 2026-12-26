import * as CandlelitScheme from '@genshin-optimizer/zzz/formula/meta/wengine/CandlelitScheme'
import { fieldForBuff, st, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'CandlelitScheme'
const [, ch] = trans('wengine', key)
const cond = CandlelitScheme.conditionals
const buff = CandlelitScheme.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: st('uponLaunch.1', { val1: '$t(skills.exSpecial)' }),
      metadata: cond.exSpecialUsed,
      fields: [fieldForBuff(buff.cond_crit_)],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('enemyHpBelowHalf'),
      metadata: cond.enemyHpBelowHalf,
      fields: [fieldForBuff(buff.cond_common_dmg_)],
    },
  },
])
