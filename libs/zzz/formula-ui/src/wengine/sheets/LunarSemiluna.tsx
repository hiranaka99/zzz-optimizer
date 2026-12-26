import * as LunarSemiluna from '@genshin-optimizer/zzz/formula/meta/wengine/LunarSemiluna'
import { fieldForBuff, st } from '../../util'
import { wengineSheet } from '../components'

const key = 'LunarSemiluna'
const cond = LunarSemiluna.conditionals
const buff = LunarSemiluna.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: st('uponLaunch.1', { val1: '$t(skills.exSpecial)' }),
      metadata: cond.exSpecialUsed,
      fields: [fieldForBuff(buff.cond_basic_dmg_)],
    },
  },
])
