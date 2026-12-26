import * as MoonlightLullaby from '@genshin-optimizer/zzz/formula/meta/disc/MoonlightLullaby'
import { fieldForBuff, st } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'MoonlightLullaby'
const cond = MoonlightLullaby.conditionals
const buff = MoonlightLullaby.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: st('uponLaunch.2', {
          val1: '$t(skills.exSpecial)',
          val2: '$t(skills.ult)',
        }),
        metadata: cond.exSpecial_ult_used,
        fields: [fieldForBuff(buff.set4_common_dmg_)],
      },
    },
  ],
})
