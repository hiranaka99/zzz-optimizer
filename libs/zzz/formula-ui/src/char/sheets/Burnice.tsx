import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Burnice from '@genshin-optimizer/zzz/formula/meta/char/Burnice'
import dm from '@genshin-optimizer/zzz/stats/char/Burnice'
import { fieldForBuff, trans } from '../../util'
import { abloomDmgDocument, agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Burnice'
const [, ch] = trans('char', key)
const cond = Burnice.conditionals
const buff = Burnice.buffs
const formula = Burnice.formulas

const sheet = createBaseSheet(key, dm, {
  enhancedOnlyAbilities: ['EXSpecialAttackIntenseHeatTossingMethod'],
  hidePotentialUntilAwakened: true,
  perSkillAbility: {
    special: {
      EXSpecialAttackIntenseHeatTossingMethod: [
        {
          type: 'conditional',
          conditional: {
            label: ch('abloom'),
            metadata: cond.abloom,
            fields: [
              fieldForBuff(buff.exSpecial_ether_anom_mv_mult_),
              fieldForBuff(buff.exSpecial_electric_anom_mv_mult_),
              fieldForBuff(buff.exSpecial_fire_anom_mv_mult_),
              fieldForBuff(buff.exSpecial_physical_anom_mv_mult_),
              fieldForBuff(buff.exSpecial_ice_anom_mv_mult_),
              fieldForBuff(buff.exSpecial_wind_anom_mv_mult_),
            ],
          },
        },
        abloomDmgDocument(formula.exSpecialAbloomDmg),
      ],
    },
  },
  core: [
    {
      type: 'fields',
      fields: [
        agentField(formula.core_afterburn_dmg),
        agentField(formula.core_afterburn_anomBuildup),

        agentField(buff.core_afterburn_dmg_),
      ],
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [agentField(buff.ability_fire_anomBuildup_)],
    },
  ],
  potential: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.potential_anomMas),
        fieldForBuff(buff.potential_common_dmg_),
      ],
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('m1_afterburn_mv_mult'),
          fieldValue: dm.m1.afterburn_dmg * 100,
          unit: '%',
        },
        agentField(
          buff.m1_afterburn_fire_anomBuildup_,
          'm1_afterburn_anomBuildup'
        ),
      ],
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m2Cond'),
        metadata: cond.thermal_penetration,
        fields: [fieldForBuff(buff.m2_pen_)],
      },
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [
        agentField(buff.m4_exSpecial_crit_),
        agentField(buff.m4_assistSkill_crit_),
      ],
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [
        agentField(formula.m6_additional_afterburn_dmg),
        agentField(formula.m6_burn_dmg),
      ],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('m6Cond'),
        metadata: cond.exSpecial_active,
        fields: [
          fieldForBuff(buff.m6_burn_fire_resIgn_),
          agentField(buff.m6_fire_resIgn_, 'm6_fire_resIgn'),
        ],
      },
    },
  ],
})

export default sheet
