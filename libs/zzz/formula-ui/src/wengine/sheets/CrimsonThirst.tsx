import * as CrimsonThirst from '@genshin-optimizer/zzz/formula/meta/wengine/CrimsonThirst'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'CrimsonThirst'
const [, ch] = trans('wengine', key)
const cond = CrimsonThirst.conditionals
const buff = CrimsonThirst.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [
      fieldForBuff(buff.passive_crit_),
      fieldForBuff(buff.passive_electric_dmg_),
    ],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('exSpecialMaim'),
      metadata: cond.exSpecialMaim,
      fields: [fieldForBuff(buff.cond_electric_sharp_dmg_)],
    },
  },
])
