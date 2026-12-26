import * as CauldronOfClarity from '@genshin-optimizer/zzz/formula/meta/wengine/CauldronOfClarity'
import { fieldForBuff, st } from '../../util'
import { wengineSheet } from '../components'

const key = 'CauldronOfClarity'
const cond = CauldronOfClarity.conditionals
const buff = CauldronOfClarity.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: st('uponLaunch.1', { val1: '$t(skills.exSpecial)' }),
      metadata: cond.exSpecialActivated,
      fields: [
        fieldForBuff(buff.cond_common_dmg_),
        fieldForBuff(buff.cond_crit_),
      ],
    },
  },
])
