import * as ThunderMetal from '@genshin-optimizer/zzz/formula/meta/disc/ThunderMetal'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'ThunderMetal'
const [, ch] = trans('disc', key)
const cond = ThunderMetal.conditionals
const buff = ThunderMetal.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond'),
        metadata: cond.enemy_shocked,
        fields: [fieldForBuff(buff.set4_cond_enemy_shocked_atk_)],
      },
    },
  ],
})
