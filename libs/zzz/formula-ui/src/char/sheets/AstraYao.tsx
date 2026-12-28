import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as AstraYao from '@genshin-optimizer/zzz/formula/meta/char/AstraYao'
import dm from '@genshin-optimizer/zzz/stats/char/AstraYao'
import { fieldForBuff, trans } from '../../util'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'AstraYao'
const [, ch] = trans('char', key)
const cond = AstraYao.conditionals
const buff = AstraYao.buffs
const formula = AstraYao.formulas

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    special: {
      IdyllicCadenza: [
        {
          type: 'conditional',
          conditional: {
            label: ch('idyllic_cadenzaCond'),
            metadata: cond.idyllic_cadenza,
            fields: [
              fieldForBuff(buff.common_dmg_),
              fieldForBuff(buff.crit_dmg_),
            ],
          },
        },
      ],
    },
    chain: {
      UltimateFantasianSonata: [
        {
          type: 'fields',
          fields: [agentField(formula.ultimate_heal, 'ult_heal')],
        },
      ],
    },
  },
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.graceful_andante,
        fields: [fieldForBuff(buff.core_atk)],
      },
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m1Cond'),
        metadata: cond.attack_hits,
        fields: [fieldForBuff(buff.m1_resRed_)],
      },
    },
  ],
  m2: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('m2_atkBuffInc_'),
          fieldValue: dm.m2.atk_ * 100,
          unit: '%',
        },
        {
          title: ch('m2_maxIncrease'),
          fieldValue: dm.m2.max_increase,
        },
      ],
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m4_attack_quickAssist_extraDmg),
        fieldForBuff(buff.m4_anomaly_quickAssist_anomBuildup_),
        fieldForBuff(buff.m4_stun_quickAssist_dazeInc_),
      ],
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [agentField(buff.m6_mv_mult_), agentField(buff.m6_crit_)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('m6Cond'),
        metadata: cond.precise_assist_triggered,
        fields: [agentField(buff.m6_capriccio_crit_)],
      },
    },
  ],
})

export default sheet
