import * as SteelCushion from '@genshin-optimizer/zzz/formula/meta/wengine/SteelCushion'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'SteelCushion'
const [, ch] = trans('wengine', key)
const cond = SteelCushion.conditionals
const buff = SteelCushion.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_physical_dmg_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.hit_behind,
      fields: [fieldForBuff(buff.cond_dmg_)],
    },
  },
])
