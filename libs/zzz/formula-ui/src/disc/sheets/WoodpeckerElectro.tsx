import * as WoodpeckerElectro from '@genshin-optimizer/zzz/formula/meta/disc/WoodpeckerElectro'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'WoodpeckerElectro'
const [, ch] = trans('disc', key)
const cond = WoodpeckerElectro.conditionals
const buff = WoodpeckerElectro.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond'),
        metadata: cond.crit_basic_dodge_ex,
        fields: [fieldForBuff(buff.set4_cond_crit_basic_dodge_ex_atk_)],
      },
    },
  ],
})
