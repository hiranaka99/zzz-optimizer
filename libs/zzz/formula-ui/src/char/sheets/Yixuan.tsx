import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Yixuan from '@genshin-optimizer/zzz/formula/meta/char/Yixuan'
import dm from '@genshin-optimizer/zzz/stats/char/Yixuan'
import { fieldForBuff, trans } from '../../util'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Yixuan'
const [, ch] = trans('char', key)
const cond = Yixuan.conditionals
const buff = Yixuan.buffs
const formula = Yixuan.formulas

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'fields',
      fields: [
        agentField(buff.core_dmg_),
        fieldForBuff(buff.core_exSpecial_dmg_),
        fieldForBuff(buff.core_assistFollowUp_dmg_),
        fieldForBuff(buff.core_chain_dmg_),
        fieldForBuff(buff.core_ult_dmg_),
      ],
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [agentField(formula.ability_dmg), agentField(buff.ability_dmg_)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('meditationCond'),
        metadata: cond.meditation,
        fields: [fieldForBuff(buff.ability_crit_dmg_)],
      },
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m1_crit_), agentField(formula.m1_dmg)],
    },
  ],
  m2: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m2_ult_ether_resIgn_),
        fieldForBuff(buff.m2_exSpecial_ether_resIgn_),
        agentField(formula.m2_dmg),
      ],
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m4Cond'),
        metadata: cond.tranquility,
        fields: [agentField(buff.m4_dmg_)],
      },
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m6_sheer_dmg_)],
    },
  ],
})

export default sheet
