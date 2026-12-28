import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as StarlightBilly from '@genshin-optimizer/zzz/formula/meta/char/StarlightBilly'
import dm from '@genshin-optimizer/zzz/stats/char/StarlightBilly'
import { fieldForBuff, trans } from '../../util'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'StarlightBilly'
const [, ch] = trans('char', key)
const buff = StarlightBilly.buffs
const cond = StarlightBilly.conditionals

const core: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('driveSuppression', { duration: dm.core.duration }),
      metadata: cond.driveSuppression,
      fields: [agentField(buff.core_crit_dmg_)],
    },
  },
]

const ability: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('starlight', { duration: dm.ability.starlight_duration }),
      metadata: cond.starlight,
      fields: [
        agentField(buff.ability_chain_dmg_),
        agentField(buff.ability_ult_dmg_),
        agentField(buff.ability_exSpecial_dmg_),
        agentField(buff.ability_fullThrottle_dmg_),
      ],
    },
  },
]

const m1: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('m1Cond', { duration: dm.m1.duration }),
      metadata: cond.exSpecialHit,
      fields: [fieldForBuff(buff.m1_physical_resIgn_)],
    },
  },
]
const m2: Document[] = [
  {
    type: 'fields',
    fields: [agentField(buff.m2_dmg_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('turbocharged'),
      metadata: cond.turbocharged,
      fields: [agentField(buff.m2_turbocharged_crit_dmg_)],
    },
  },
]
const m4: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('m4Stacks', { duration: dm.m4.duration }),
      metadata: cond.m4Stacks,
      fields: [agentField(buff.m4_crit_dmg_)],
    },
  },
]
const m6: Document[] = [
  {
    type: 'fields',
    fields: [agentField(buff.m6_sheer_dmg_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('brilliantStarlight'),
      metadata: cond.brilliantStarlight,
      fields: [agentField(buff.m6_brilliantStarlight_addlMult_)],
    },
  },
]

const sheet = createBaseSheet(key, dm, { core, ability, m1, m2, m4, m6 })

export default sheet
