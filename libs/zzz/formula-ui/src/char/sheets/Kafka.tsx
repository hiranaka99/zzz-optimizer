import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Kafka from '@genshin-optimizer/zzz/formula/meta/char/Kafka'
import dm from '@genshin-optimizer/zzz/stats/char/Kafka'
import { trans } from '../../util'
import { enemyDisorderDocuments } from '../anomalyDocuments'
import { buffFieldFor, createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Kafka'
const [, ch] = trans('char', key)
const cond = Kafka.conditionals
const buff = Kafka.buffs
const buffField = buffFieldFor(key, buff)
const formula = Kafka.formulas

/** A Lightning Surge formula, titled from char_Kafka */
const lightningSurgeDocuments = (name: keyof typeof formula) =>
  enemyDisorderDocuments(ch(name), formula[name].tag)
/** A Polarity Disorder, which uses the stats of whoever built the Anomaly */
const polarityDisorderDocuments = (name: keyof typeof formula) =>
  enemyDisorderDocuments(ch(name), formula[name].tag, key)

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    basic: {
      BasicAttackTorture: lightningSurgeDocuments('basic_lightningSurge_dmg'),
      BasicAttackDiscordantEcho: polarityDisorderDocuments(
        'basic_polarityDisorder_dmg'
      ),
    },
    special: {
      EXSpecialAttackNocturneHuntRecitative: lightningSurgeDocuments(
        'exSpecial_lightningSurge_dmg'
      ),
      EXSpecialAttackNocturneHuntAria: [
        {
          type: 'conditional',
          conditional: {
            label: ch('no_electric_anomaly'),
            metadata: cond.no_electric_anomaly,
            fields: [buffField('aria_anomBuildup_')],
          },
        },
      ],
    },
    chain: {
      UltimateRequiemForYesterday: polarityDisorderDocuments(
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
    ...lightningSurgeDocuments('core_lightningSurge_dmg'),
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
        buffField('m1_lightningSurge_resIgn_'),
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
  m4: lightningSurgeDocuments('m4_lightningSurge_dmg'),
  m6: [
    {
      type: 'fields',
      fields: [buffField('m6_recitative_defIgn_')],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('m6_after_ult', { uses: dm.m6.discountedUses }),
        metadata: cond.m6_after_ult,
        fields: [buffField('m6_recitative_anomBuildup_')],
      },
    },
  ],
})

export default sheet
