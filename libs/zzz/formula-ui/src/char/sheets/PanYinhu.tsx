import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as PanYinhu from '@genshin-optimizer/zzz/formula/meta/char/PanYinhu'
import dm from '@genshin-optimizer/zzz/stats/char/PanYinhu'
import { fieldForBuff, trans } from '../../util'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'PanYinhu'
const [, ch] = trans('char', key)
const cond = PanYinhu.conditionals
const buff = PanYinhu.buffs
const formula = PanYinhu.formulas

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    chain: {
      UltimateAFeastFitForAnEmperor: [
        {
          type: 'fields',
          fields: [
            agentField(formula.ultimate_heal),
            agentField(formula.ultimate_healOverTime),
          ],
        },
      ],
    },
  },
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.meridian_flow,
        fields: [fieldForBuff(buff.core_sheerForce)],
      },
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('abilityCond'),
        metadata: cond.depleted_qi,
        fields: [fieldForBuff(buff.ability_common_dmg_)],
      },
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m1_common_dmg_)],
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [agentField(formula.m4_heal)],
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('m6_sheerForce'),
          fieldValue: dm.m6.sheerForce * 100,
          unit: '%',
        },
        {
          title: ch('m6_maxSheerForce'),
          fieldValue: dm.m6.max_sheerForce,
        },
      ],
    },
  ],
})

export default sheet
