import type {
  ConditionalDocument,
  Document,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Yuzuha from '@genshin-optimizer/zzz/formula/meta/char/Yuzuha'
import dm from '@genshin-optimizer/zzz/stats/char/Yuzuha'
import { st, trans } from '../../util'
import { buffFieldFor, createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Yuzuha'
const [, ch] = trans('char', key)
const cond = Yuzuha.conditionals
const buff = Yuzuha.buffs
const buffField = buffFieldFor(key, buff)
const formula = Yuzuha.formulas

const sugarburstAnomBuildup = {
  type: 'fields',
  fields: [buffField('basic_anomBuildup_')],
} satisfies Document

// Shown where Flavor Match is explained and above both hits it changes. Each
// occurrence edits the same saved choice. Unset is Physical.
const flavorMatchDocument: ConditionalDocument = {
  type: 'conditional',
  conditional: {
    label: (_, value) =>
      ch('flavorMatch', {
        attribute: `$t(sheet:attributes.${cond.flavorMatch.list[value - 1] ?? 'physical'})`,
      }),
    metadata: cond.flavorMatch,
    unsetOption: 'physical',
  },
}
const sugarburstDocuments: Document[] = [
  flavorMatchDocument,
  sugarburstAnomBuildup,
]

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    basic: {
      BasicAttackSugarburstSparkles: sugarburstDocuments,
      BasicAttackSugarburstSparklesMax: sugarburstDocuments,
    },
    special: { SweetScare: [flavorMatchDocument] },
  },
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.tanuki_wish,
        fields: [
          fieldForBuff(buff.core_atk),
          fieldForBuff(buff.core_common_dmg_),
        ],
      },
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.tanuki_wish,
        fields: [
          fieldForBuff(buff.ability_anomBuildup_),
          fieldForBuff(buff.ability_anomaly_buff_),
          fieldForBuff(buff.ability_disorder_buff_),
        ],
      },
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m1Cond'),
        metadata: cond.sweet_scare,
        fields: [fieldForBuff(buff.m1_resRed_)],
      },
    },
    {
      type: 'fields',
      fields: [
        {
          title: ch('m1_buffInc_'),
          fieldValue: dm.m1.buffInc_ * 100,
          unit: '%',
        },
      ],
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: st('uponHit.2', {
          val1: '$t(skills.exSpecial)',
          val2: '$t(skills.ult)',
        }),
        metadata: cond.exSpecial_ult_hit,
        fields: [
          fieldForBuff(buff.m2_common_dmg_),
          fieldForBuff(buff.m2_anomBuildup_),
        ],
      },
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m4_assistFollowUp_dmg_),
        fieldForBuff(buff.m4_assistFollowUp_anomBuildup_),
      ],
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('m6_dmg'),
          fieldRef: formula.m6_dmg.tag,
        },
      ],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('m6Cond'),
        metadata: cond.powerful_shell_hits,
        fields: [fieldForBuff(buff.m6_addl_disorder_)],
      },
    },
  ],
})

export default sheet
