import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Ben from '@genshin-optimizer/zzz/formula/meta/char/Ben'
import dm from '@genshin-optimizer/zzz/stats/char/Ben'
import { fieldForBuff, trans } from '../../util'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Ben'
const [, ch] = trans('char', key)
const cond = Ben.conditionals
const buff = Ben.buffs
const formula = Ben.formulas

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    special: {
      SpecialAttackFiscalFist: [
        {
          type: 'fields',
          fields: [agentField(formula.special_shield)],
        },
      ],
      EXSpecialAttackCashflowCounter: [
        {
          type: 'fields',
          fields: [agentField(formula.special_shield)],
        },
      ],
    },
  },
  core: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.core_atk), agentField(formula.core_shield)],
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('abilityCond'),
        metadata: cond.shieldOn,
        fields: [fieldForBuff(buff.ability_crit_)],
      },
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m1Cond'),
        metadata: cond.enemyBlocked,
        fields: [fieldForBuff(buff.m1_dmg_red_)],
      },
    },
  ],
  m2: [
    {
      type: 'fields',
      fields: [agentField(buff.m2_blockCounter_flat_dmg)],
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m1Cond'),
        metadata: cond.enemyBlocked,
        fields: [agentField(buff.m4_dmg_)],
      },
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m6Cond'),
        metadata: cond.attackLaunched,
        fields: [
          fieldForBuff(buff.m6_basic_dazeInc_),
          fieldForBuff(buff.m6_dash_dazeInc_),
          fieldForBuff(buff.m6_dodgeCounter_dazeInc_),
        ],
      },
    },
  ],
})

export default sheet
