import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Harumasa from '@genshin-optimizer/zzz/formula/meta/char/Harumasa'
import dm from '@genshin-optimizer/zzz/stats/char/Harumasa'
import { trans } from '../../util'
import { buffFieldFor, createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Harumasa'
const [, ch] = trans('char', key)
const cond = Harumasa.conditionals
const buff = Harumasa.buffs
const buffField = buffFieldFor(key, buff)
const formula = Harumasa.formulas

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'fields',
      fields: [buffField('core_dash_crit_'), fieldForBuff(buff.core_ult_crit_)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.gleaming_edge,
        fields: [
          buffField('core_dash_crit_dmg_'),
          fieldForBuff(buff.core_ult_crit_dmg_),
        ],
      },
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('abilityCond'),
        metadata: cond.enemy_anomaly,
        fields: [fieldForBuff(buff.ability_common_dmg_)],
      },
    },
  ],
  hidePotentialUntilAwakened: true,
  potential: [
    {
      type: 'conditional',
      conditional: {
        label: ch('potentialCond'),
        metadata: cond.focus,
        fields: [
          fieldForBuff(buff.potential_atk_),
          fieldForBuff(buff.potential_dash_electric_resIgn_),
        ],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m2Cond'),
        metadata: cond.electro_blitz,
        fields: [buffField('m2_dash_dmg_')],
      },
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m6Cond'),
        metadata: cond.haOtoNoYa,
        fields: [fieldForBuff(buff.m6_electric_resIgn_)],
      },
    },
    // Optimize reads a target's title from the `fields` documents only
    {
      type: 'fields',
      fields: [{ title: ch('m6_dmg'), fieldRef: formula.m6_dmg.tag }],
    },
  ],
})

export default sheet
