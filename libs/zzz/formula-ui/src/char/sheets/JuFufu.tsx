import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { JuFufu } from '@genshin-optimizer/zzz/formula'
import { st, trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'JuFufu'
const [, ch] = trans('char', key)
const cond = JuFufu.conditionals
const buff = JuFufu.buffs
const formula = JuFufu.formulas

const sheet = createBaseSheet(key, {
  headerOnlyAbilities: [
    'DashAttackTigerSevenFormsMountainKingsGameMomentum',
    'DashAttackTigerSevenFormsMountainKingsGameHuWei',
  ],
  core: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('enhancedImpact'),
          fieldRef: buff.core_enhanced_impact.tag,
          showZero: true,
        },
      ],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.tigers_roar,
        fields: [
          { ...fieldForBuff(buff.core_crit_dmg_), showZero: true },
          { ...fieldForBuff(buff.core_chain_dmg_), showZero: true },
          { ...fieldForBuff(buff.core_ult_dmg_), showZero: true },
          { ...fieldForBuff(buff.core_impact), showZero: true },
        ],
      },
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('tigersRoarHit'),
        metadata: cond.tigers_roar_hit,
        fields: [{ ...fieldForBuff(buff.ability_stun_), showZero: true }],
      },
    },
  ],
  potential: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.tigers_roar,
        fields: [
          {
            title: ch('potential_chain_final_dmg_'),
            fieldRef: buff.potential_chain_final_dmg_.tag,
            showZero: true,
          },
          {
            title: ch('potential_ult_final_dmg_'),
            fieldRef: buff.potential_ult_final_dmg_.tag,
            showZero: true,
          },
        ],
      },
    },
    {
      type: 'fields',
      fields: [
        {
          title: ch('potential_basic_hu_wei_dazeInc_'),
          fieldRef: buff.potential_basic_hu_wei_dazeInc_.tag,
          showZero: true,
        },
        {
          title: ch('potential_dash_hu_wei_dazeInc_'),
          fieldRef: buff.potential_dash_hu_wei_dazeInc_.tag,
          showZero: true,
        },
      ],
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m1_crit_)],
    },
    {
      type: 'conditional',
      conditional: {
        label: st('uponLaunch.1', { val1: '$t(skills.chain)' }),
        metadata: cond.chain_hit,
        fields: [{ ...fieldForBuff(buff.m1_stun_), showZero: true }],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.tigers_roar,
        fields: [{ ...fieldForBuff(buff.m2_crit_dmg_), showZero: true }],
      },
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.tigers_roar,
        fields: [{ ...fieldForBuff(buff.m4_crit_dmg_), showZero: true }],
      },
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m6_chain_dmg_),
        {
          title: st('dmg'),
          fieldRef: formula.m6_dmg.tag,
        },
      ],
    },
  ],
})

export default sheet
