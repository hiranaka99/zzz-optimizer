import * as ProtoPunk from '@genshin-optimizer/zzz/formula/meta/disc/ProtoPunk'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'ProtoPunk'
const [, ch] = trans('disc', key)
const cond = ProtoPunk.conditionals
const buff = ProtoPunk.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond'),
        metadata: cond.def_assist_or_evasive_assist,
        fields: [
          fieldForBuff(buff.set4_cond_def_assist_or_evasive_assist_dmg_),
        ],
      },
    },
  ],
})
