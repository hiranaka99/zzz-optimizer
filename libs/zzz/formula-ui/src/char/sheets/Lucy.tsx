import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Lucy from '@genshin-optimizer/zzz/formula/meta/char/Lucy'
import dm from '@genshin-optimizer/zzz/stats/char/Lucy'
import { st, trans } from '../../util'
import { buffFieldFor, createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Lucy'
const [, ch] = trans('char', key)
const cond = Lucy.conditionals
const buff = Lucy.buffs
const buffField = buffFieldFor(key, buff)
const formula = Lucy.formulas

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    special: {
      CheerOn: [
        {
          type: 'conditional',
          conditional: {
            label: ch('cheerOnCond'),
            metadata: cond.cheerOn,
            fields: [fieldForBuff(buff.exSpecial_atk)],
          },
        },
      ],
    },
  },
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('cheerOnCond'),
        metadata: cond.cheerOn,
        fields: [fieldForBuff(buff.core_atk)],
      },
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [buffField('ability_crit_'), buffField('ability_crit_dmg_')],
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('cheerOnCond'),
        metadata: cond.cheerOn,
        fields: [fieldForBuff(buff.m4_crit_dmg_)],
      },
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
