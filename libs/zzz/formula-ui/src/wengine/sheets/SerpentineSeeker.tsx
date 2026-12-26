import * as SerpentineSeeker from '@genshin-optimizer/zzz/formula/meta/wengine/SerpentineSeeker'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'SerpentineSeeker'
const [, ch] = trans('wengine', key)
const cond = SerpentineSeeker.conditionals
const buff = SerpentineSeeker.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_crit_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.energyConsumed,
      fields: [fieldForBuff(buff.cond_electric_defIgn_)],
    },
  },
])
