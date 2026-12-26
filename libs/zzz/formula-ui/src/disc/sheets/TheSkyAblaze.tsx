import * as TheSkyAblaze from '@genshin-optimizer/zzz/formula/meta/disc/TheSkyAblaze'
import { fieldForBuff, st } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'TheSkyAblaze'
const cond = TheSkyAblaze.conditionals
const buff = TheSkyAblaze.buffs

export default discSheet(key, {
  4: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.set4_crit_dmg_)],
    },
    {
      type: 'conditional',
      conditional: {
        label: st('uponLaunch.2', {
          val1: '$t(skills.exSpecial)',
          val2: '$t(skills.ult)',
        }),
        metadata: cond.exSpecialUltUsed,
        fields: [fieldForBuff(buff.set4_atk_)],
      },
    },
  ],
})
