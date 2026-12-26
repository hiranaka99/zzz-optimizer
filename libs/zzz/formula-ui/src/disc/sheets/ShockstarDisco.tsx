import * as ShockstarDisco from '@genshin-optimizer/zzz/formula/meta/disc/ShockstarDisco'
import { trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'ShockstarDisco'
const [, ch] = trans('disc', key)
const buff = ShockstarDisco.buffs

export default discSheet(key, {
  4: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('set4_basic_dash_dodgeCounter_daze_'),
          fieldRef: buff.set4_basic_dash_dodgeCounter_daze_.tag,
        },
      ],
    },
  ],
})
