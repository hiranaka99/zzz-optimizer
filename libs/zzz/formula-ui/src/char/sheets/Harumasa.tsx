import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Harumasa from '@genshin-optimizer/zzz/formula/meta/char/Harumasa'
import dm from '@genshin-optimizer/zzz/stats/char/Harumasa'
import { fieldForBuff, trans } from '../../util'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Harumasa'
const [, ch] = trans('char', key)
const cond = Harumasa.conditionals
const buff = Harumasa.buffs
const formula = Harumasa.formulas

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'fields',
      fields: [
        agentField(buff.core_dash_crit_),
        fieldForBuff(buff.core_ult_crit_),
      ],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.gleaming_edge,
        fields: [
          agentField(buff.core_dash_crit_dmg_),
          fieldForBuff(buff.core_ult_crit_dmg_),
        ],
      },
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('abilityCond'),
        metadata: cond.enemy_anomaly,
        fields: [fieldForBuff(buff.ability_common_dmg_)],
      },
    },
  ],
  hidePotentialUntilAwakened: true,
  potential: [
    {
      type: 'conditional',
      conditional: {
        label: ch('potentialCond'),
        metadata: cond.focus,
        fields: [
          fieldForBuff(buff.potential_atk_),
          fieldForBuff(buff.potential_dash_electric_resIgn_),
        ],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m2Cond'),
        metadata: cond.electro_blitz,
        fields: [agentField(buff.m2_dash_dmg_)],
      },
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m6Cond'),
        metadata: cond.haOtoNoYa,
        fields: [fieldForBuff(buff.m6_electric_resIgn_)],
      },
    },
    // Optimize reads a target's title from the `fields` documents only
    {
      type: 'fields',
      fields: [agentField(formula.m6_dmg)],
    },
  ],
})

export default sheet
