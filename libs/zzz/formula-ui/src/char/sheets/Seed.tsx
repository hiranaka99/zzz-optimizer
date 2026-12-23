import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Seed from '@genshin-optimizer/zzz/formula/meta/char/Seed'
import dm from '@genshin-optimizer/zzz/stats/char/Seed'
import { trans } from '../../util'
import { buffFieldFor, createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Seed'
const [, ch] = trans('char', key)
const cond = Seed.conditionals
const buff = Seed.buffs
const formula = Seed.formulas
const buffField = buffFieldFor(key, buff)

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond.onslaught'),
        metadata: cond.onslaught,
        fields: [
          fieldForBuff(buff.core_atk),
          fieldForBuff(buff.core_crit_dmg_),
        ],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond.directStrike'),
        metadata: cond.directStrike,
        fields: [
          fieldForBuff(buff.core_vanguard_atk),
          fieldForBuff(buff.core_vanguard_crit_dmg_),
        ],
      },
    },
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.core_dmg_),
        fieldForBuff(buff.core_vanguard_dmg_),
      ],
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.ability_basic_dmg_),
        fieldForBuff(buff.ability_basic_electric_resIgn_),
        fieldForBuff(buff.ability_ult_dmg_),
        fieldForBuff(buff.ability_ult_electric_resIgn_),
      ],
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m1_basic_crit_dmg_)],
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond.onslaught'),
        metadata: cond.onslaught,
        fields: [fieldForBuff(buff.m2_defIgn_)],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond.directStrike'),
        metadata: cond.directStrike,
        fields: [fieldForBuff(buff.m2_vanguard_defIgn_)],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('m2Cond'),
        metadata: cond.energy_consumed,
        fields: [buffField('m2_slaughter_dmg_')],
      },
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond.onslaught'),
        metadata: cond.onslaught,
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond.directStrike'),
        metadata: cond.directStrike,
      },
    },
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m4_ult_dmg_)],
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m6_crit_dmg_),
        {
          title: ch('m6_dmg'),
          fieldRef: formula.m6_dmg.tag,
        },
      ],
    },
  ],
})

export default sheet
