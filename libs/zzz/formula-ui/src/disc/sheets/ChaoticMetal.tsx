import * as ChaoticMetal from '@genshin-optimizer/zzz/formula/meta/disc/ChaoticMetal'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'ChaoticMetal'
const [, ch] = trans('disc', key)
const cond = ChaoticMetal.conditionals
const buff = ChaoticMetal.buffs

export default discSheet(key, {
  4: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.set4_passive)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond'),
        metadata: cond.trigger_corruption,
        fields: [fieldForBuff(buff.set4_cond_trigger_corruption)],
      },
    },
  ],
})
