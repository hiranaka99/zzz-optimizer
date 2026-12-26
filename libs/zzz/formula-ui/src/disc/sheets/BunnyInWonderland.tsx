import * as BunnyInWonderland from '@genshin-optimizer/zzz/formula/meta/disc/BunnyInWonderland'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'BunnyInWonderland'
const [, ch] = trans('disc', key)
const cond = BunnyInWonderland.conditionals
const buff = BunnyInWonderland.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond'),
        metadata: cond.exSpecial_assist,
        fields: [fieldForBuff(buff.set4_dmg_)],
      },
    },
  ],
})
