import * as FangedMetal from '@genshin-optimizer/zzz/formula/meta/disc/FangedMetal'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'FangedMetal'
const [, ch] = trans('disc', key)
const cond = FangedMetal.conditionals
const buff = FangedMetal.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond'),
        metadata: cond.inflict_assault,
        fields: [fieldForBuff(buff.set4_cond_inflict_assault)],
      },
    },
  ],
})
