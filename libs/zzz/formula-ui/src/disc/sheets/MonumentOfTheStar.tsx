import * as MonumentOfTheStar from '@genshin-optimizer/zzz/formula/meta/disc/MonumentOfTheStar'
import { fieldForBuff } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'MonumentOfTheStar'
const buff = MonumentOfTheStar.buffs

export default discSheet(key, {
  4: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.set4_crit_),
        fieldForBuff(buff.set4_fire_sharp_defIgn_),
      ],
    },
  ],
})
