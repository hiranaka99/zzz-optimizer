import * as PolarMetal from '@genshin-optimizer/zzz/formula/meta/disc/PolarMetal'
import { trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'PolarMetal'
const [, ch] = trans('disc', key)
const cond = PolarMetal.conditionals
const buff = PolarMetal.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond'),
        metadata: cond.freeze_shatter,
      },
    },
    {
      type: 'fields',
      fields: [
        {
          title: ch('set4_basic_dash_dmg_'),
          fieldRef: buff.set4_basic_dash_dmg_.tag,
        },
      ],
    },
  ],
})
