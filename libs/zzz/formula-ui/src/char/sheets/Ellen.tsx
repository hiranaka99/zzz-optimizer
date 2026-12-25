import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Ellen from '@genshin-optimizer/zzz/formula/meta/char/Ellen'
import dm from '@genshin-optimizer/zzz/stats/char/Ellen'
import { st, trans } from '../../util'
import { buffFieldFor, createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Ellen'
const [, ch] = trans('char', key)
const cond = Ellen.conditionals
const buff = Ellen.buffs
const buffField = buffFieldFor(key, buff)

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'fields',
      fields: [
        buffField('core_basic_crit_dmg_'),
        buffField('core_dash_crit_dmg_'),
        fieldForBuff(buff.core_chain_crit_dmg_),
        fieldForBuff(buff.core_ult_crit_dmg_),
      ],
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: st('dealsDamage.1', { val1: '$t(attributes.ice)' }),
        metadata: cond.ice_attacks,
        fields: [
          fieldForBuff(buff.ability_ice_dmg_),
          fieldForBuff(buff.ability_crit_dmg_),
          fieldForBuff(buff.ability_ice_resIgn_),
        ],
      },
    },
  ],
  potential: [
    {
      type: 'conditional',
      conditional: {
        label: st('dealsDamage.1', { val1: '$t(attributes.ice)' }),
        metadata: cond.ice_attacks,
        fields: [
          fieldForBuff(buff.ability_crit_dmg_),
          fieldForBuff(buff.ability_ice_resIgn_),
        ],
      },
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m1Cond'),
        metadata: cond.flash_freeze_consumed,
        fields: [fieldForBuff(buff.m1_crit_)],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m2Cond'),
        metadata: cond.flash_freeze,
        fields: [fieldForBuff(buff.m2_exSpecial_crit_dmg_)],
      },
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m6Cond'),
        metadata: cond.exSpecial_chain_quickCharge,
        fields: [fieldForBuff(buff.m6_pen_)],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('m6Cond2'),
        metadata: cond.feast_begins,
        fields: [buffField('m6_dash_dmg_')],
      },
    },
  ],
})

export default sheet
