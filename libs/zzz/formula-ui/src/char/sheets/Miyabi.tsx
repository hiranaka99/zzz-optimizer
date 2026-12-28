import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Miyabi from '@genshin-optimizer/zzz/formula/meta/char/Miyabi'
import dm from '@genshin-optimizer/zzz/stats/char/Miyabi'
import { fieldForBuff, st, trans } from '../../util'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Miyabi'
const [, ch] = trans('char', key)
const cond = Miyabi.conditionals
const buff = Miyabi.buffs
const formula = Miyabi.formulas

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    chain: {
      UltimateLingeringSnow: [
        {
          type: 'conditional',
          conditional: {
            label: st('uponLaunch.1', { val1: '$t(skills.ult)' }),
            metadata: cond.ult_used,
            fields: [fieldForBuff(buff.ult_ice_dmg_)],
          },
        },
      ],
    },
  },
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreIcefireCond'),
        metadata: cond.icefire,
        fields: [fieldForBuff(buff.core_frost_anomBuildup_)],
      },
    },
    {
      type: 'fields',
      fields: [agentField(formula.core_frostburnBreak_dmg)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('coreFrostburnCond'),
        metadata: cond.frostburn,
        fields: [fieldForBuff(buff.core_anomBuildup_)],
      },
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [agentField(buff.ability_dmg_)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('abilityCond'),
        metadata: cond.disorder_triggered,
        fields: [agentField(buff.ability_ice_resIgn_)],
      },
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m1Cond'),
        metadata: cond.fallen_frost,
        fields: [agentField(buff.m1_defIgn_)],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('m1Cond2'),
        metadata: cond.level_3_charge_hit,
        fields: [fieldForBuff(buff.m1_anomBuildup_)],
      },
    },
  ],
  m2: [
    {
      type: 'fields',
      fields: [
        agentField(buff.m2_dmg_),
        fieldForBuff(buff.m2_dodgeCounter_dmg_),
        fieldForBuff(buff.m2_crit_),
      ],
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [agentField(buff.m4_frostburnBreak_dmg_)],
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m6Cond'),
        metadata: cond.polar,
        fields: [agentField(buff.m6_dmg_)],
      },
    },
  ],
})

export default sheet
