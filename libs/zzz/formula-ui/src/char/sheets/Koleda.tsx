import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Koleda from '@genshin-optimizer/zzz/formula/meta/char/Koleda'
import dm from '@genshin-optimizer/zzz/stats/char/Koleda'
import { st, trans } from '../../util'
import { buffFieldFor, createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Koleda'
const [, ch] = trans('char', key)
const cond = Koleda.conditionals
const buff = Koleda.buffs
const buffField = buffFieldFor(key, buff)

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    basic: {
      BasicAttackSmashNBash: [
        {
          type: 'conditional',
          conditional: {
            label: ch('furnaceFire'),
            metadata: cond.furnaceFire,
            fields: [
              fieldForBuff(buff.basic_common_dmg_),
              buffField('basic_dmg_'),
              buffField('basic_dazeInc_'),
            ],
          },
        },
      ],
    },
    special: {
      EXSpecialAttackBoilingFurnace: [
        {
          type: 'conditional',
          conditional: {
            label: ch('quickUseCond'),
            metadata: cond.quick_use,
            fields: [
              {
                title: ch('exSpecial_dazeInc_'),
                fieldRef: buff.exSpecial_dazeInc_.tag,
              },
            ],
          },
        },
        {
          type: 'fields',
          fields: [
            {
              title: ch('exSpecial_teamwork_dazeInc_'),
              fieldRef: buff.exSpecial_teamwork_dazeInc_.tag,
            },
          ],
        },
      ],
    },
  },
  core: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.core_exSpecial_dazeInc_),
        {
          title: ch('core_dazeInc_'),
          fieldRef: buff.core_dazeInc_.tag,
        },
      ],
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: st('uponLaunch.1', { val1: '$t(skills.exSpecial)' }),
        metadata: cond.exSpecial_debuff,
        fields: [fieldForBuff(buff.ability_chain_dmg_)],
      },
    },
  ],
  potential: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.potential_laceration_dmg_),
        fieldForBuff(buff.potential_crit_dmg_),
      ],
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('quickUseCond'),
        metadata: cond.quick_use,
        fields: [
          fieldForBuff(buff.m1_special_dazeInc_),
          fieldForBuff(buff.m1_exSpecial_dazeInc_),
        ],
      },
    },
    {
      type: 'fields',
      fields: [buffField('m1_teamwork_dazeInc_')],
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m4Cond'),
        metadata: cond.charge,
        fields: [
          fieldForBuff(buff.m4_chain_dmg_),
          fieldForBuff(buff.m4_ult_dmg_),
        ],
      },
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('m6_explosion_addlMult_'),
          fieldRef: buff.m6_explosion_addlMult_.tag,
        },
      ],
    },
  ],
})

export default sheet
