import * as InfernoMetal from '@genshin-optimizer/zzz/formula/meta/disc/InfernoMetal'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'InfernoMetal'
const [, ch] = trans('disc', key)
const cond = InfernoMetal.conditionals
const buff = InfernoMetal.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond'),
        metadata: cond.hitting_burning_enemy,
        fields: [fieldForBuff(buff.set4_cond_hitting_burning_enemy)],
      },
    },
  ],
})
