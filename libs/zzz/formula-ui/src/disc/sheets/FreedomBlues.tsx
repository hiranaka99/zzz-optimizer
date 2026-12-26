import * as FreedomBlues from '@genshin-optimizer/zzz/formula/meta/disc/FreedomBlues'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'FreedomBlues'
const [, ch] = trans('disc', key)
const cond = FreedomBlues.conditionals
const buff = FreedomBlues.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond'),
        metadata: cond.exSpecialHit,
        fields: [fieldForBuff(buff.anomBuildupRes_)],
      },
    },
  ],
})
