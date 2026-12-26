import * as SwingJazz from '@genshin-optimizer/zzz/formula/meta/disc/SwingJazz'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'SwingJazz'
const [, ch] = trans('disc', key)
const cond = SwingJazz.conditionals
const buff = SwingJazz.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond'),
        metadata: cond.chain_or_ult,
        fields: [fieldForBuff(buff.set4_cond_chain_or_ult)],
      },
    },
  ],
})
