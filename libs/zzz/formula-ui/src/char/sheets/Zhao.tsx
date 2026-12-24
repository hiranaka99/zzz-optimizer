import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Zhao from '@genshin-optimizer/zzz/formula/meta/char/Zhao'
import dm from '@genshin-optimizer/zzz/stats/char/Zhao'
import { st, trans } from '../../util'
import { buffFieldFor, createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Zhao'
const [, ch] = trans('char', key)
const cond = Zhao.conditionals
const buff = Zhao.buffs
const buffField = buffFieldFor(key, buff)
const formula = Zhao.formulas

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    basic: {
      BasicAttackFinalVerdict: [
        {
          type: 'conditional',
          conditional: {
            label: ch('finalVerdictCond'),
            metadata: cond.chargeTime,
            fields: [
              buffField('basic_flat_dmg'),
              fieldForBuff(buff.chain_flat_dmg),
              fieldForBuff(buff.assistFollowUp_flat_dmg),
            ],
          },
        },
      ],
    },
    special: {
      SpecialAttackShatterfrostSurge: [
        {
          type: 'fields',
          fields: [
            { title: ch('special_heal'), fieldRef: formula.special_heal.tag },
          ],
        },
      ],
      EXSpecialAttackFrostflowTundra: [
        {
          type: 'fields',
          fields: [
            {
              title: ch('exSpecial_heal'),
              fieldRef: formula.exSpecial_heal.tag,
            },
          ],
        },
      ],
    },
  },
  core: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.core_crit_)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('etherVeilWellspringCond'),
        metadata: cond.etherVeilWellspring,
        fields: [fieldForBuff(buff.core_hp_), fieldForBuff(buff.core_atk)],
      },
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('abilityCond'),
        metadata: cond.inEtherVeil,
        // Wellspring and squad members' Ether Veils also turn this buff on
        fields: [buffField('ability_common_dmg_')],
      },
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: st('offField'),
        metadata: cond.offField,
        fields: [fieldForBuff(buff.m1_resIgn_)],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m2Cond'),
        metadata: cond.recoversHp,
        fields: [fieldForBuff(buff.m2_atk_), fieldForBuff(buff.m2_team_atk_)],
      },
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m4_ult_crit_dmg_),
        fieldForBuff(buff.m4_chain_crit_dmg_),
        buffField('m4_basic_crit_dmg_'),
      ],
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('m6CoreBuff'),
          fieldValue: dm.m6.critIncrease_ * 100,
          unit: '%',
        },
        {
          title: ch('m6ChargeIncrease'),
          fieldValue: dm.m6.finalVerdictChargeIncrease_ * 100,
          unit: '%',
        },
      ],
    },
  ],
})

export default sheet
