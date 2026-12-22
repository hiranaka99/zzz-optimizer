import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as StarlightBilly from '@genshin-optimizer/zzz/formula/meta/char/StarlightBilly'
import dm from '@genshin-optimizer/zzz/stats/char/StarlightBilly'
import { trans } from '../../util'
import { buffFieldFor, createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'StarlightBilly'
const [, ch] = trans('char', key)
const cond = StarlightBilly.conditionals
const buffField = buffFieldFor(key, StarlightBilly.buffs)

// --- Core Passive ---
const core: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('driveSuppression', { duration: dm.core.duration }),
      metadata: cond.driveSuppression,
      fields: [buffField('core_crit_dmg_')],
    },
  },
]

// --- Additional Ability ---
const ability: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('starlight', { duration: dm.ability.starlight_duration }),
      metadata: cond.starlight,
      fields: [
        buffField('ability_chain_dmg_'),
        buffField('ability_ult_dmg_'),
        buffField('ability_exSpecial_dmg_'),
        buffField('ability_fullThrottle_dmg_'),
      ],
    },
  },
]

// --- Mindscapes ---
const m1: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('m1Cond', { duration: dm.m1.duration }),
      metadata: cond.exSpecialHit,
      fields: [fieldForBuff(StarlightBilly.buffs.m1_physical_resIgn_)],
    },
  },
]
const m2: Document[] = [
  {
    type: 'fields',
    fields: [buffField('m2_dmg_')],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('turbocharged'),
      metadata: cond.turbocharged,
      fields: [buffField('m2_turbocharged_crit_dmg_')],
    },
  },
]
const m4: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('m4Stacks', { duration: dm.m4.duration }),
      metadata: cond.m4Stacks,
      fields: [buffField('m4_crit_dmg_')],
    },
  },
]
const m6: Document[] = [
  {
    type: 'fields',
    fields: [buffField('m6_sheer_dmg_')],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('brilliantStarlight'),
      metadata: cond.brilliantStarlight,
      fields: [buffField('m6_brilliantStarlight_addlMult_')],
    },
  },
]

const sheet = createBaseSheet(key, dm, { core, ability, m1, m2, m4, m6 })

export default sheet
