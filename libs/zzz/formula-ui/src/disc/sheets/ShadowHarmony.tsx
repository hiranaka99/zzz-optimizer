import * as ShadowHarmony from '@genshin-optimizer/zzz/formula/meta/disc/ShadowHarmony'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'ShadowHarmony'
const [, ch] = trans('disc', key)
const cond = ShadowHarmony.conditionals
const buff = ShadowHarmony.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond_stacks'),
        metadata: cond.stacks,
        fields: [
          fieldForBuff(buff.set4_stack_atk_),
          fieldForBuff(buff.set4_stack_crit_),
        ],
      },
    },
  ],
})
