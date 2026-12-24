import type { IFormulaData } from '@genshin-optimizer/game-opt/engine'
import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import * as Yidhari from '@genshin-optimizer/zzz/formula/meta/char/Yidhari'
import dm from '@genshin-optimizer/zzz/stats/char/Yidhari'
import type { ReactNode } from 'react'
import { trans } from '../../util'
import { buffFieldFor, createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Yidhari'
const [, ch] = trans('char', key)
const cond = Yidhari.conditionals
const buff = Yidhari.buffs
const formula = Yidhari.formulas
const buffField = buffFieldFor(key, buff)

/**
 * A heal from missing HP, below the setting it depends on. Optimize reads its
 * title from the `fields` document, not from a setting's own fields
 */
const missingHpHeal = (
  title: ReactNode,
  { tag }: IFormulaData<Tag>
): Document[] => [
  {
    type: 'conditional',
    conditional: { label: ch('coreCond'), metadata: cond.missingHp },
  },
  { type: 'fields', fields: [{ title, fieldRef: tag, showZero: false }] },
]

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    basic: {
      BasicAttackCrushingStrike: [
        {
          type: 'fields',
          fields: [
            {
              title: ch('crushingStrike_heal'),
              fieldRef: formula.crushingStrike_heal.tag,
            },
          ],
        },
        {
          type: 'conditional',
          conditional: {
            label: ch('crushingStrikeCharge'),
            metadata: cond.crushingStrikeCharge,
            fields: [buffField('crushingStrike_common_dmg_')],
          },
        },
      ],
    },
    special: {
      EXSpecialAttackFrostCoil: missingHpHeal(
        ch('frostCoil_heal'),
        formula.frostCoil_heal
      ),
      EXSpecialAttackGlacialCrush: missingHpHeal(
        ch('glacialCrush_heal'),
        formula.glacialCrush_heal
      ),
    },
    chain: {
      EtherVeilWellspring: [
        {
          type: 'conditional',
          conditional: {
            label: ch('etherVeilCond'),
            metadata: cond.etherVeil,
            fields: [fieldForBuff(buff.etherVeil_hp_)],
          },
        },
      ],
    },
  },
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.missingHp,
        fields: [fieldForBuff(buff.core_common_dmg_)],
      },
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.missingHp,
        fields: [fieldForBuff(buff.ability_crit_dmg_)],
      },
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m1_basic_ice_resIgn_),
        fieldForBuff(buff.m1_exSpecial_ice_resIgn_),
      ],
    },
    ...missingHpHeal(ch('m1_glacialCrush_heal'), formula.m1_glacialCrush_heal),
  ],
  m2: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m2_crit_dmg_)],
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('etherVeilCond'),
        metadata: cond.etherVeil,
        // Squad members' Wellsprings also turn this buff on
        fields: [buffField('m4_hp_')],
      },
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: ch('eruditionCond'),
        metadata: cond.erudition,
        fields: [fieldForBuff(buff.m6_sheer_dmg_)],
      },
    },
    {
      type: 'fields',
      fields: [
        {
          title: ch('m6_heal'),
          fieldRef: formula.m6_heal.tag,
        },
      ],
    },
  ],
})

export default sheet
