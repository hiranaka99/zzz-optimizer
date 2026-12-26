import * as HalfSugarBunny from '@genshin-optimizer/zzz/formula/meta/wengine/HalfSugarBunny'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'HalfSugarBunny'
const [, ch] = trans('wengine', key)
const cond = HalfSugarBunny.conditionals
const buff = HalfSugarBunny.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [
      fieldForBuff(buff.passive_enerRegen),
      fieldForBuff(buff.passive_atk_),
      fieldForBuff(buff.passive_hp_),
    ],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('activateExtendEtherVeil'),
      metadata: cond.activateExtendEtherVeil,
      fields: [fieldForBuff(buff.cond_crit_dmg_)],
    },
  },
])
