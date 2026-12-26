import * as ShiningAria from '@genshin-optimizer/zzz/formula/meta/disc/ShiningAria'
import { fieldForBuff, st } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'ShiningAria'
const cond = ShiningAria.conditionals
const buff = ShiningAria.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: st('uponHit.1', { val1: '$t(skills.basic)' }),
        metadata: cond.enemyHit,
        fields: [
          fieldForBuff(buff.set4_anomProf),
          fieldForBuff(buff.set4_common_dmg_),
        ],
      },
    },
  ],
})
