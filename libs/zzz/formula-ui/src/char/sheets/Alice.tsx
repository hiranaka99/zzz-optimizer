import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Alice from '@genshin-optimizer/zzz/formula/meta/char/Alice'
import dm from '@genshin-optimizer/zzz/stats/char/Alice'
import { st, trans } from '../../util'
import { buffFieldFor, createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Alice'
const [, ch] = trans('char', key)
const cond = Alice.conditionals
const buff = Alice.buffs
const buffField = buffFieldFor(key, buff)
const formula = Alice.formulas

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('core_tick_dmg'),
          fieldRef: formula.core_tick_dmg.tag,
        },
        fieldForBuff(buff.core_addl_disorder_),
      ],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond2'),
        metadata: cond.assault_triggered,
        fields: [fieldForBuff(buff.core_physical_anomBuildup_)],
      },
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.ability_anomProf)],
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond2'),
        metadata: cond.assault_triggered,
        fields: [fieldForBuff(buff.m1_defRed_)],
      },
    },
  ],
  m2: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m2_physical_anomaly_buff_),
        fieldForBuff(buff.m2_physical_disorder_buff_),
      ],
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m4_physical_resIgn_),
        buffField('m4_basic_anomBuildup_'),
      ],
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [
        {
          title: st('dmg'),
          fieldRef: formula.m6_dmg.tag,
        },
      ],
    },
  ],
})

export default sheet
