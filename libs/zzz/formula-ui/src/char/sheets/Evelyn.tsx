import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Evelyn from '@genshin-optimizer/zzz/formula/meta/char/Evelyn'
import dm from '@genshin-optimizer/zzz/stats/char/Evelyn'
import { fieldForBuff, trans } from '../../util'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Evelyn'
const [, ch] = trans('char', key)
const cond = Evelyn.conditionals
const buff = Evelyn.buffs
const formula = Evelyn.formulas

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.binding_seal,
        fields: [fieldForBuff(buff.core_crit_)],
      },
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [
        agentField(buff.ability_chain_ult_dmg_, 'ability_dmg_'),
        agentField(buff.ability_chainSkill_mv_mult, 'ability_mv_mult'),
      ],
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m1Cond'),
        metadata: cond.enemy_bound,
        fields: [fieldForBuff(buff.m1_defIgn_)],
      },
    },
  ],
  m2: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m2_atk_)],
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [agentField(formula.m4_shield)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('m4Cond'),
        metadata: cond.m4_shield_exists,
        fields: [fieldForBuff(buff.m4_crit_dmg_)],
      },
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [agentField(formula.m6_follow_up_dmg_, 'm6_follow_up_dmg')],
    },
  ],
})

export default sheet
