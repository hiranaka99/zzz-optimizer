import * as BranchBladeSong from '@genshin-optimizer/zzz/formula/meta/disc/BranchBladeSong'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'BranchBladeSong'
const [, ch] = trans('disc', key)
const cond = BranchBladeSong.conditionals
const buff = BranchBladeSong.buffs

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
        metadata: cond.apply_or_trigger,
        fields: [fieldForBuff(buff.set4_cond)],
      },
    },
  ],
})
