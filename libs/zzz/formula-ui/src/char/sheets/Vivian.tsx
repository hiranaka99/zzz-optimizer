import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Vivian from '@genshin-optimizer/zzz/formula/meta/char/Vivian'
import dm from '@genshin-optimizer/zzz/stats/char/Vivian'
import { trans } from '../../util'
import { abloomDmgDocument, createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Vivian'
const [, ch] = trans('char', key)
const cond = Vivian.conditionals
const buff = Vivian.buffs
const formula = Vivian.formulas

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreAbloom'),
        metadata: cond.abloom,
        fields: [
          fieldForBuff(buff.core_ether_anom_mv_mult_),
          fieldForBuff(buff.core_electric_anom_mv_mult_),
          fieldForBuff(buff.core_fire_anom_mv_mult_),
          fieldForBuff(buff.core_physical_anom_mv_mult_),
          fieldForBuff(buff.core_ice_anom_mv_mult_),
          fieldForBuff(buff.core_wind_anom_mv_mult_),
        ],
      },
    },
    abloomDmgDocument(key, formula.coreAbloomDmg),
    {
      type: 'fields',
      fields: [
        {
          title: ch('core_prophecy_dmg'),
          fieldRef: formula.core_prophecy_dmg.tag,
        },
      ],
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.ability_corruption_dmg_),
        fieldForBuff(buff.ability_corruption_disorder_dmg_),
      ],
    },
  ],
  potential: [
    {
      type: 'fields',
      fields: [
        // fieldForBuff's title names only the stat; this is Featherbloom's only
        {
          title: ch('potential_featherbloom_anomBuildup_'),
          fieldRef: buff.potential_featherbloom_anomBuildup_.tag,
        },
        fieldForBuff(buff.potential_disorder_dmg_),
      ],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('featherbloomStacksCond'),
        metadata: cond.featherbloom_stacks,
        fields: [
          fieldForBuff(buff.potential_common_dmg_),
          fieldForBuff(buff.potential_anomMas),
        ],
      },
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('prophecyCond'),
        metadata: cond.prophecy,
        fields: [
          fieldForBuff(buff.m1_anomaly_dmg_),
          fieldForBuff(buff.m1_disorder_dmg_),
        ],
      },
    },
  ],
  m2: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m2_ether_anomBuildup_),
        fieldForBuff(buff.m2_resIgn_),
      ],
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('m4_crit_'),
          fieldRef: buff.m4_crit_.tag,
        },
      ],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('m4Cond'),
        metadata: cond.fluttering_featherbloom_used,
        fields: [fieldForBuff(buff.m4_atk_)],
      },
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m6_ether_dmg_)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('guardFeathersCond'),
        metadata: cond.guard_feathers_consumed,
        fields: [
          fieldForBuff(buff.m6_ether_anom_mv_mult_),
          fieldForBuff(buff.m6_electric_anom_mv_mult_),
          fieldForBuff(buff.m6_fire_anom_mv_mult_),
          fieldForBuff(buff.m6_physical_anom_mv_mult_),
          fieldForBuff(buff.m6_ice_anom_mv_mult_),
          fieldForBuff(buff.m6_wind_anom_mv_mult_),
        ],
      },
    },
    abloomDmgDocument(key, formula.m6_guard_feather_abloom_dmg),
  ],
})

export default sheet
