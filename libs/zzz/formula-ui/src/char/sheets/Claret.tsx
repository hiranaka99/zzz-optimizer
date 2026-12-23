import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Claret from '@genshin-optimizer/zzz/formula/meta/char/Claret'
import dm from '@genshin-optimizer/zzz/stats/char/Claret'
import { trans } from '../../util'
import { buffFieldFor, createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Claret'
const [, ch] = trans('char', key)
const cond = Claret.conditionals
const buff = Claret.buffs
const buffField = buffFieldFor(key, buff)

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.core_initial_crit_)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('crimsonInscription'),
        metadata: cond.crimsonInscription,
        fields: [
          fieldForBuff(buff.core_crit_),
          fieldForBuff(buff.core_gashBuildup_),
        ],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('perfectDodge'),
        metadata: cond.perfectDodge,
        fields: [buffField('core_basic_dmg_')],
      },
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('remnantEdge'),
        metadata: cond.remnantEdge,
        fields: [fieldForBuff(buff.ability_laceration_dmg_)],
      },
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('lacerationTriggered'),
        metadata: cond.lacerationTriggered,
        fields: [fieldForBuff(buff.m1_gashBuildup_)],
      },
    },
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m1_maim_mult_)],
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('crimsonInscription'),
        metadata: cond.crimsonInscription,
        fields: [fieldForBuff(buff.m2_electric_resIgn_)],
      },
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [
        buffField('m4_basic_dmg_'),
        fieldForBuff(buff.m4_chain_dmg_),
        fieldForBuff(buff.m4_ult_dmg_),
      ],
    },
  ],
})

export default sheet
