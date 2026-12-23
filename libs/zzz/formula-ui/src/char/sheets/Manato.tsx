import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Manato from '@genshin-optimizer/zzz/formula/meta/char/Manato'
import dm from '@genshin-optimizer/zzz/stats/char/Manato'
import { st, trans } from '../../util'
import { buffFieldFor, createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Manato'
const [, ch] = trans('char', key)
const cond = Manato.conditionals
const buff = Manato.buffs
const buffField = buffFieldFor(key, buff)
const formula = Manato.formulas

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    special: {
      EXSpecialAttackReturnToAshesFall: [
        {
          type: 'fields',
          fields: [
            {
              title: ch('exSpecial_heal'),
              fieldRef: formula.exSpecial_heal.tag,
            },
          ],
        },
      ],
    },
  },
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond.consumingHp'),
        metadata: cond.consumingHp_consecutiveStrikes,
        fields: [
          buffField('core_basic_crit_dmg_'),
          buffField('core_assistFollowUp_crit_dmg_'),
        ],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond.moltenEdge'),
        metadata: cond.moltenEdge,
        fields: [
          fieldForBuff(buff.core_crit_),
          fieldForBuff(buff.core_fire_dmg_),
        ],
      },
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [
        { title: ch('ability_heal'), fieldRef: formula.ability_heal.tag },
      ],
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m1Cond'),
        metadata: cond.hpTallied,
        fields: [
          fieldForBuff(buff.m1_assistFollowUp_fire_dmg_),
          fieldForBuff(buff.m1_basic_fire_dmg_),
        ],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond.moltenEdge'),
        metadata: cond.moltenEdge,
        fields: [fieldForBuff(buff.m2_fire_resIgn_)],
      },
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m4_hp_)],
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: st('uponHit.1', { val1: '$t(skills.assistFollowUp)' }),
        metadata: cond.assistFollowUpHitsEnemy,
        fields: [fieldForBuff(buff.m6_fire_dmg_)],
      },
    },
  ],
})

export default sheet
