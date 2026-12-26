import * as CattyLuck from '@genshin-optimizer/zzz/formula/meta/wengine/CattyLuck'
import { fieldForBuff, st } from '../../util'
import { wengineSheet } from '../components'

const key = 'CattyLuck'
const cond = CattyLuck.conditionals
const buff = CattyLuck.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_def_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: st('uponLaunch.1', { val1: '$t(skills.exSpecial)' }),
      metadata: cond.exSpecialUsed,
      fields: [fieldForBuff(buff.cond_def_)],
    },
  },
])
