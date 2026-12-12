import {
  type CharacterKey,
  sigridHeaderOnlyAbilities,
} from '@genshin-optimizer/zzz/consts'
import { own, Sigrid } from '@genshin-optimizer/zzz/formula'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Sigrid'
const [chg, ch] = trans('char', key)
const cond = Sigrid.conditionals
const buff = Sigrid.buffs
const { core, m2 } = mappedStats.char[key]

function buffField(name: keyof typeof buff) {
  return { title: ch(name), fieldRef: buff[name].tag }
}

const sheet = createBaseSheet(key, {
  headerOnlyAbilities:
    sigridHeaderOnlyAbilities satisfies readonly (keyof typeof mappedStats.char.Sigrid.basic)[],
  core: [
    {
      type: 'text',
      text: ch('timing', {
        stance: core.stanceDurations.join('/'),
        extended: core.stanceDurations
          .map((s) => s + m2.stanceExtension)
          .join('/'),
        duration: core.duration,
        extension: core.extension,
        maxDuration: core.maxDuration,
      }),
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('aerialPatrolSpear'),
        metadata: cond.aerialPatrolSpear,
        fields: [{ ...fieldForBuff(buff.core_stunned_mult_), showZero: true }],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: (calc) =>
          ch(
            calc.withTag({ src: key }).compute(own.char.mindscape).val >= 4
              ? 'skyKnightM4'
              : 'skyKnight'
          ),
        metadata: cond.skyKnight,
        fields: [{ ...fieldForBuff(buff.core_crit_), showZero: true }],
      },
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [buffField('ability_atk')],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('contamination'),
        metadata: cond.contamination,
        fields: [buffField('ability_contamination_common_dmg_')],
      },
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [buffField('m1_atk_')],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('overflow'),
        metadata: cond.overflow,
        fields: [{ ...buffField('m1_overflow_addlMult_'), showZero: true }],
      },
    },
  ],
  m2: [
    // The opening line of Sky Knight lists the Unbridled Spear hits.
    { type: 'text', text: chg('core.desc.0.0') },
    {
      type: 'fields',
      fields: [buffField('m2_pen_')],
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [{ ...fieldForBuff(buff.m4_common_dmg_), showZero: true }],
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [
        buffField('m6_stage1_addlMult_'),
        buffField('m6_stage2_addlMult_'),
        buffField('m6_stage3_addlMult_'),
      ],
    },
  ],
  perSkillAbility: {
    basic: {
      BasicAttackConvergingSpear: [
        {
          type: 'conditional',
          conditional: {
            label: ch('successfulBlock'),
            metadata: cond.successfulBlock,
            fields: [buffField('successfulBlock_dazeInc_')],
          },
        },
      ],
    },
    chain: {
      ChainAttackEncroachingIce: [
        {
          type: 'conditional',
          conditional: {
            label: ch('tempered'),
            metadata: cond.tempered,
            fields: [buffField('tempered_dmg_')],
          },
        },
      ],
    },
  },
})

export default sheet
