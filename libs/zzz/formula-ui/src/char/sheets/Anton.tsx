import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Anton from '@genshin-optimizer/zzz/formula/meta/char/Anton'
import dm from '@genshin-optimizer/zzz/stats/char/Anton'
import { fieldForBuff, st, trans } from '../../util'
import { AntonShockSource } from '../AntonShockSource'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Anton'
const [, ch] = trans('char', key)
const cond = Anton.conditionals
const buff = Anton.buffs
const formula = Anton.formulas

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'fields',
      fields: [
        agentField(buff.core_piledriver_dmg_),
        agentField(buff.core_drill_dmg_),
      ],
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('abilityCond'),
        metadata: cond.burst_mode,
      },
    },
    {
      type: 'fields',
      fields: [
        { title: ch('shockSource'), fieldValue: <AntonShockSource /> },
        agentField(formula.ability_shock_dmg),
      ],
    },
  ],
  m2: [
    {
      type: 'fields',
      fields: [agentField(formula.m2_shield)],
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: st('uponLaunch.2', {
          val1: '$t(skills.chain)',
          val2: '$t(skills.ult)',
        }),
        metadata: cond.chain_ult_used,
        fields: [fieldForBuff(buff.m4_crit_)],
      },
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m6Cond'),
        metadata: cond.piledriver_crits,
        fields: [agentField(buff.m6_dmg_)],
      },
    },
  ],
})

export default sheet
