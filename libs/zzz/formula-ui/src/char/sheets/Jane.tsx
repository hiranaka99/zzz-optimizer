import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Jane from '@genshin-optimizer/zzz/formula/meta/char/Jane'
import dm from '@genshin-optimizer/zzz/stats/char/Jane'
import { trans } from '../../util'
import { buffFieldFor, createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Jane'
const [, ch] = trans('char', key)
const cond = Jane.conditionals
const buff = Jane.buffs
const buffField = buffFieldFor(key, buff)
const formula = Jane.formulas

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    basic: {
      Passion: [
        {
          type: 'conditional',
          conditional: {
            label: ch('passionCond'),
            metadata: cond.passion,
            fields: [
              fieldForBuff(buff.passion_physical_anomBuildup_),
              fieldForBuff(buff.passion_atk),
            ],
          },
        },
      ],
    },
  },
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('gnawedCond'),
        metadata: cond.gnawed,
        fields: [
          fieldForBuff(buff.core_assault_crit_),
          fieldForBuff(buff.core_assault_crit_dmg_),
        ],
      },
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('abilityCond'),
        metadata: cond.enemy_suffering_anomaly,
        fields: [fieldForBuff(buff.ability_physical_anomBuildup_)],
      },
    },
  ],
  hidePotentialUntilAwakened: true,
  potential: [
    {
      type: 'fields',
      fields: [buffField('potential_assault_crit_dmg_')],
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('passionCond'),
        metadata: cond.passion,
        fields: [
          fieldForBuff(buff.m1_physical_anomBuildup_),
          fieldForBuff(buff.m1_common_dmg_),
        ],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('gnawedCond'),
        metadata: cond.gnawed,
        fields: [
          buffField('m2_defIgn_'),
          fieldForBuff(buff.m2_assault_defIgn_),
          fieldForBuff(buff.m2_assault_crit_dmg_),
        ],
      },
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m4Cond'),
        metadata: cond.assault_or_disorder_triggered,
        fields: [fieldForBuff(buff.m4_anomaly_dmg_)],
      },
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: ch('passionCond'),
        metadata: cond.passion,
        fields: [fieldForBuff(buff.m6_crit_), fieldForBuff(buff.m6_crit_dmg_)],
      },
    },
    {
      type: 'fields',
      fields: [
        {
          title: ch('m6_additional_dmg'),
          fieldRef: formula.m6_additional_dmg.tag,
        },
      ],
    },
  ],
})

export default sheet
