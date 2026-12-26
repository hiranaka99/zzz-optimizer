import * as StarlightRiderFaceplate from '@genshin-optimizer/zzz/formula/meta/wengine/StarlightRiderFaceplate'
import { fieldForBuff, st } from '../../util'
import { wengineSheet } from '../components'

const key = 'StarlightRiderFaceplate'
const cond = StarlightRiderFaceplate.conditionals
const buff = StarlightRiderFaceplate.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_crit_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: st('uponLaunch.1', { val1: '$t(skills.special)' }),
      metadata: cond.specialUsed,
      fields: [fieldForBuff(buff.cond_physical_sheer_dmg_)],
    },
  },
])
