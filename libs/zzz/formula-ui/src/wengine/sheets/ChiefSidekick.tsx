import * as ChiefSidekick from '@genshin-optimizer/zzz/formula/meta/wengine/ChiefSidekick'
import { fieldForBuff, st, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'ChiefSidekick'
const [, ch] = trans('wengine', key)
const cond = ChiefSidekick.conditionals
const buff = ChiefSidekick.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [
      fieldForBuff(buff.passive_impact),
      fieldForBuff(buff.passive_fire_resIgn_),
    ],
  },
  {
    type: 'conditional',
    conditional: {
      label: st('offField'),
      metadata: cond.offField,
      fields: [fieldForBuff(buff.cond_energyRegen)],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond_fireExSpecialUsed'),
      metadata: cond.fireExSpecialUsed,
      fields: [fieldForBuff(buff.cond_common_dmg_)],
    },
  },
])
