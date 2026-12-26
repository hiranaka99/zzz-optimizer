import * as ThornedRose from '@genshin-optimizer/zzz/formula/meta/disc/ThornedRose'
import { fieldForBuff } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'ThornedRose'
const buff = ThornedRose.buffs

export default discSheet(key, {
  4: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.set4_dmg_), fieldForBuff(buff.set4_crit_)],
    },
  ],
})
