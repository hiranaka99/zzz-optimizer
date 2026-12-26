import * as YunkuiTales from '@genshin-optimizer/zzz/formula/meta/disc/YunkuiTales'
import { fieldForBuff, st } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'YunkuiTales'
const cond = YunkuiTales.conditionals
const buff = YunkuiTales.buffs

export default discSheet(key, {
  2: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.set2)],
    },
  ],
  4: [
    {
      type: 'conditional',
      conditional: {
        metadata: cond.uponLaunchExSpecialChainOrUlt,
        label: st('uponLaunch.3', {
          val1: '$t(skills.exSpecial)',
          val2: '$t(skills.chain)',
          val3: '$t(skills.ult)',
        }),
        fields: [
          fieldForBuff(buff.set4_crit_),
          fieldForBuff(buff.set4_sheer_dmg_),
        ],
      },
    },
  ],
})
