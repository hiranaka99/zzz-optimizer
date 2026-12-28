import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Lycaon from '@genshin-optimizer/zzz/formula/meta/char/Lycaon'
import dm from '@genshin-optimizer/zzz/stats/char/Lycaon'
import { fieldForBuff, trans } from '../../util'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Lycaon'
const [, ch] = trans('char', key)
const cond = Lycaon.conditionals
const buff = Lycaon.buffs
const formula = Lycaon.formulas

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'fields',
      fields: [
        agentField(buff.core_basic_dazeInc_),
        fieldForBuff(buff.core_dodgeCounter_dazeInc_),
        fieldForBuff(buff.core_dash_dazeInc_),
      ],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.exSpecial_assistFollowUp_hit,
        fields: [
          fieldForBuff(buff.core_ice_resRed_),
          agentField(buff.core_fire_dmg_),
          agentField(buff.core_electric_dmg_),
          agentField(buff.core_ether_dmg_),
          agentField(buff.core_physical_dmg_),
          agentField(buff.core_wind_dmg_),
        ],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('durationLeft'),
        metadata: cond.durationLeft,
        fields: [agentField(buff.core_assistFollowUp_dazeInc_)],
      },
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('abilityCond'),
        metadata: cond.stunned_enemy_hit,
        fields: [fieldForBuff(buff.ability_stun_)],
      },
    },
  ],
  potential: [
    {
      type: 'conditional',
      conditional: {
        label: ch('potentialCond'),
        metadata: cond.glacialRush,
        fields: [
          agentField(buff.potential_basic_impact_),
          agentField(buff.potential_dash_impact_),
          agentField(buff.potential_dodgeCounter_impact_),
        ],
      },
    },
  ],
  hidePotentialUntilAwakened: true,
  m1: [
    {
      type: 'fields',
      fields: [
        agentField(buff.m1_dazeInc_),
        agentField(buff.m1_fullCharge_dazeInc_),
      ],
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [agentField(formula.m4_shield)],
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m6Cond'),
        metadata: cond.charged_hits,
        fields: [fieldForBuff(buff.m6_common_dmg_)],
      },
    },
  ],
})

export default sheet
