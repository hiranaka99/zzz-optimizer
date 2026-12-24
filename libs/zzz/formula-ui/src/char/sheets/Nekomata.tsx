import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Nekomata from '@genshin-optimizer/zzz/formula/meta/char/Nekomata'
import dm from '@genshin-optimizer/zzz/stats/char/Nekomata'
import { st, trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Nekomata'
const [, ch] = trans('char', key)
const cond = Nekomata.conditionals
const buff = Nekomata.buffs
const formula = Nekomata.formulas

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.dodgeCounter_quickAssist_hit,
        fields: [fieldForBuff(buff.core_common_dmg_)],
      },
    },
    {
      type: 'fields',
      fields: [
        {
          title: ch('super_mean_pawprint_dmg'),
          fieldRef: formula.super_mean_pawprint_dmg.tag,
          showZero: false,
        },
      ],
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('abilityCond'),
        metadata: cond.assaults_inflicted,
        fields: [
          fieldForBuff(buff.ability_exSpecial_dmg_),
          fieldForBuff(buff.ability_dodgeCounter_dmg_),
        ],
      },
    },
  ],
  potential: [
    {
      type: 'conditional',
      conditional: {
        label: ch('potentialCond'),
        metadata: cond.pawpad_ambush,
        fields: [fieldForBuff(buff.potential_crit_dmg_)],
      },
    },
  ],
  hidePotentialUntilAwakened: true,
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m1Cond'),
        metadata: cond.from_behind,
        fields: [fieldForBuff(buff.m1_physical_resIgn_)],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m2Cond'),
        metadata: cond.one_enemy_onField,
        fields: [fieldForBuff(buff.m2_enerGenRate_)],
      },
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: st('uponLaunch.1', { val1: '$t(skills.exSpecial)' }),
        metadata: cond.exSpecials_used,
        fields: [fieldForBuff(buff.m4_crit_)],
      },
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: st('uponLaunch.2', {
          val1: '$t(skills.chain)',
          val2: '$t(skills.ult)',
        }),
        metadata: cond.chain_ult_used,
        fields: [fieldForBuff(buff.m6_crit_dmg_)],
      },
    },
  ],
})

export default sheet
