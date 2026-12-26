import * as DawnsBloom from '@genshin-optimizer/zzz/formula/meta/disc/DawnsBloom'
import { fieldForBuff, st } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'DawnsBloom'
const cond = DawnsBloom.conditionals
const buff = DawnsBloom.buffs

export default discSheet(key, {
  2: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.set2_basic_dmg_)],
    },
  ],
  4: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.set4_basic_dmg_)],
    },
    {
      type: 'conditional',
      conditional: {
        label: st('uponLaunch.2', {
          val1: '$t(skills.exSpecial)',
          val2: '$t(skills.ult)',
        }),
        metadata: cond.exSpecial_ult_used,
        fields: [fieldForBuff(buff.set4_extra_basic_dmg_)],
      },
    },
  ],
})
