import * as WhiteWaterBallad from '@genshin-optimizer/zzz/formula/meta/disc/WhiteWaterBallad'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'WhiteWaterBallad'
const [, ch] = trans('disc', key)
const cond = WhiteWaterBallad.conditionals
const buff = WhiteWaterBallad.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond_inEtherVeil'),
        metadata: cond.inEtherVeil,
        // An Ether Veil that is on in the squad also turns this buff on
        fields: [
          {
            title: ch('set4_inEtherVeil_crit_'),
            fieldRef: buff.set4_inEtherVeil_crit_.tag,
          },
        ],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond_activateExtendVeil'),
        metadata: cond.activateExtendVeil,
        fields: [
          fieldForBuff(buff.set4_activateExtendVeil_crit_),
          fieldForBuff(buff.set4_atk_),
        ],
      },
    },
  ],
})
