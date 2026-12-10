import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Remielle } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Remielle'
const [, ch] = trans('char', key)
const cond = Remielle.conditionals
const buff = Remielle.buffs

const sheet = createBaseSheet(key, {
  core: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('refringeCoefficient'),
          fieldRef: buff.core_refringeCoefficient.tag,
        },
      ],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('refringed'),
        metadata: cond.refringed,
        fields: [fieldForBuff(buff.core_refringed_anomEffect_)],
      },
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [{ title: ch('ability_atk'), fieldRef: buff.ability_atk.tag }],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('phaseFlow'),
        metadata: cond.phaseFlow,
        fields: [fieldForBuff(buff.ability_dazeInc_)],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('prismatic'),
        metadata: cond.prismatic,
        fields: [fieldForBuff(buff.ability_anomBuildup_)],
      },
    },
  ],
  perSkillAbility: {
    special: {
      SpecialAttackOdeToDawnRadiantTurn: [
        {
          type: 'conditional',
          conditional: {
            label: ch('phaseFlow'),
            metadata: cond.phaseFlow,
            fields: [fieldForBuff(buff.radiantTurn_common_dmg_)],
          },
        },
      ],
    },
  },
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('phaseFlow'),
        metadata: cond.phaseFlow,
        fields: [
          {
            title: ch('m1_anomaly_dmg_'),
            fieldRef: buff.m1_anomaly_dmg_.tag,
          },
        ],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('prismatic'),
        metadata: cond.prismatic,
        fields: [
          {
            title: ch('m2_anomaly_defIgn_'),
            fieldRef: buff.m2_anomaly_defIgn_.tag,
          },
        ],
      },
    },
  ],
})

export default sheet
