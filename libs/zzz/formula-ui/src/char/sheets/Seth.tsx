import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Seth from '@genshin-optimizer/zzz/formula/meta/char/Seth'
import dm from '@genshin-optimizer/zzz/stats/char/Seth'
import { fieldForBuff, trans } from '../../util'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Seth'
const [, ch] = trans('char', key)
const cond = Seth.conditionals
const buff = Seth.buffs
const formula = Seth.formulas

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'fields',
      fields: [agentField(formula.core_shield)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.shield_active,
        fields: [fieldForBuff(buff.core_anomProf)],
      },
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('abilityCond'),
        metadata: cond.chain_finish_hit,
        fields: [fieldForBuff(buff.ability_anomBuildupRes_)],
      },
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('m1_shield_'),
          fieldValue: dm.m1.shield_ * 100,
          unit: '%',
        },
      ],
    },
  ],
  m2: [
    {
      type: 'fields',
      fields: [agentField(buff.m2_basic_electric_anomBuildup_)],
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m4_defensiveAssist_dazeInc_)],
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [
        agentField(buff.m6_finishingMove_addlMult_),
        agentField(buff.m6_crit_),
        agentField(buff.m6_crit_dmg_),
      ],
    },
  ],
})

export default sheet
