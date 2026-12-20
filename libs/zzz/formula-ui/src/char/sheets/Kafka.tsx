import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Kafka from '@genshin-optimizer/zzz/formula/meta/char/Kafka'
import dm from '@genshin-optimizer/zzz/stats/char/Kafka'
import { trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Kafka'
const [, ch] = trans('char', key)
const cond = Kafka.conditionals
const buff = Kafka.buffs
const formula = Kafka.formulas

/** A field for one of her Lightning Surge / Polarity Disorder formulas, titled from char_Kafka */
function disorderHitField(name: keyof typeof formula) {
  return { title: ch(name), fieldRef: formula[name].tag }
}

/** A document with only that field */
function disorderHitDocument(name: keyof typeof formula) {
  return { type: 'fields' as const, fields: [disorderHitField(name)] }
}

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    basic: {
      BasicAttackTorture: [disorderHitDocument('basic_lightningSurge_dmg')],
      BasicAttackDiscordantEcho: [
        disorderHitDocument('basic_polarityDisorder_dmg'),
      ],
    },
    special: {
      EXSpecialAttackNocturneHuntRecitative: [
        disorderHitDocument('exSpecial_lightningSurge_dmg'),
      ],
      EXSpecialAttackNocturneHuntAria: [
        {
          type: 'conditional',
          conditional: {
            label: ch('no_electric_anomaly'),
            metadata: cond.no_electric_anomaly,
            fields: [fieldForBuff(buff.aria_anomBuildup_)],
          },
        },
      ],
    },
    chain: {
      UltimateRequiemForYesterday: [
        disorderHitDocument('ult_polarityDisorder_dmg'),
      ],
    },
  },
  core: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.core_anomProf),
        disorderHitField('core_lightningSurge_dmg'),
        fieldForBuff(buff.core_disorder_special_stun_mult_),
      ],
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.ability_anomMas)],
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m1_disorder_buff_),
        fieldForBuff(buff.m1_lightningSurge_resIgn_),
      ],
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('hunters_overture'),
        metadata: cond.hunters_overture,
        fields: [
          fieldForBuff(buff.m2_anomProf),
          fieldForBuff(buff.m2_common_dmg_),
        ],
      },
    },
  ],
  m4: [disorderHitDocument('m4_lightningSurge_dmg')],
  m6: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m6_recitative_defIgn_),
        fieldForBuff(buff.m6_recitative_anomBuildup_),
      ],
    },
  ],
})

export default sheet
