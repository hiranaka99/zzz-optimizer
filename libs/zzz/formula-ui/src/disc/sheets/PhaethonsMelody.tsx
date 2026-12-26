import * as PhaethonsMelody from '@genshin-optimizer/zzz/formula/meta/disc/PhaethonsMelody'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'PhaethonsMelody'
const [, ch] = trans('disc', key)
const cond = PhaethonsMelody.conditionals
const buff = PhaethonsMelody.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond_squad_use_ex'),
        metadata: cond.squad_use_ex,
        fields: [fieldForBuff(buff.set4_squad_anomProf)],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond_not_char_use_ex'),
        metadata: cond.not_char_use_ex,
        fields: [fieldForBuff(buff.set4_not_self_ether_)],
      },
    },
  ],
})
