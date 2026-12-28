import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Soldier11 from '@genshin-optimizer/zzz/formula/meta/char/Soldier11'
import dm from '@genshin-optimizer/zzz/stats/char/Soldier11'
import { fieldForBuff, st, trans } from '../../util'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Soldier11'
const [, ch] = trans('char', key)
const cond = Soldier11.conditionals
const buff = Soldier11.buffs

const sheet = createBaseSheet(key, dm, {
  enhancedOnlyAbilities: ['BasicAttackFireAssault'],
  core: [
    {
      type: 'fields',
      fields: [agentField(buff.core_common_dmg_)],
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.ability_fire_dmg_),
        fieldForBuff(buff.ability_crit_dmg_),
      ],
    },
  ],
  hidePotentialUntilAwakened: true,
  potential: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.ability_crit_dmg_)],
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m2Cond'),
        metadata: cond.m2_stacks,
        fields: [agentField(buff.m2_common_dmg_)],
      },
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m4Cond'),
        metadata: cond.fireSuppression_triggered,
        fields: [fieldForBuff(buff.m4_dmg_red_)],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('m4Cond2'),
        metadata: cond.fireSuppression_4th_hit,
      },
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: st('uponLaunch.3', {
          val1: '$t(skills.exSpecial)',
          val2: '$t(skills.chain)',
          val3: '$t(skills.ult)',
        }),
        metadata: cond.charge_consumed,
        fields: [agentField(buff.m6_fire_resIgn_)],
      },
    },
  ],
})

export default sheet
