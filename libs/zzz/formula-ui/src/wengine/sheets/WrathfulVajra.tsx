import * as WrathfulVajra from '@genshin-optimizer/zzz/formula/meta/wengine/WrathfulVajra'
import { fieldForBuff, st } from '../../util'
import { wengineSheet } from '../components'

const key = 'WrathfulVajra'
const cond = WrathfulVajra.conditionals
const buff = WrathfulVajra.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_crit_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: st('uponLaunch.2', {
        val1: '$t(skills.exSpecial)',
        val2: '$t(skills.assistFollowUp)',
      }),
      metadata: cond.exSpecialAssistLaunched,
      fields: [fieldForBuff(buff.cond_fire_sheer_dmg_)],
    },
  },
])
