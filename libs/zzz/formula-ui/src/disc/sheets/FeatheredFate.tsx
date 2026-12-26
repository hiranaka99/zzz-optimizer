import * as FeatheredFate from '@genshin-optimizer/zzz/formula/meta/disc/FeatheredFate'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'FeatheredFate'
const [, ch] = trans('disc', key)
const cond = FeatheredFate.conditionals
const buff = FeatheredFate.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond'),
        metadata: cond.entersOrActive,
        fields: [
          fieldForBuff(buff.set4_anomProf),
          fieldForBuff(buff.set4_buff_),
        ],
      },
    },
  ],
})
