import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Kafka from '@genshin-optimizer/zzz/formula/meta/char/Kafka'
import dm from '@genshin-optimizer/zzz/stats/char/Kafka'
import { trans } from '../../util'
import { enemyAnomalyDocument } from '../anomalyDocuments'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Kafka'
const [, ch] = trans('char', key)
const cond = Kafka.conditionals
const buff = Kafka.buffs
const formula = Kafka.formulas

/**
 * One of her Lightning Surge / Polarity Disorder formulas, titled from
 * char_Kafka, under the Anomaly on the enemy that it follows
 */
function disorderHitDocuments(name: keyof typeof formula): Document[] {
  return [
    enemyAnomalyDocument,
    {
      type: 'fields',
      fields: [{ title: ch(name), fieldRef: formula[name].tag }],
    },
  ]
}

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    basic: {
      BasicAttackTorture: disorderHitDocuments('basic_lightningSurge_dmg'),
      BasicAttackDiscordantEcho: disorderHitDocuments(
        'basic_polarityDisorder_dmg'
      ),
    },
    special: {
      EXSpecialAttackNocturneHuntRecitative: disorderHitDocuments(
        'exSpecial_lightningSurge_dmg'
      ),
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
      UltimateRequiemForYesterday: disorderHitDocuments(
        'ult_polarityDisorder_dmg'
      ),
    },
  },
  core: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.core_anomProf),
        fieldForBuff(buff.core_disorder_special_stun_mult_),
      ],
    },
    ...disorderHitDocuments('core_lightningSurge_dmg'),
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
  m4: disorderHitDocuments('m4_lightningSurge_dmg'),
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
