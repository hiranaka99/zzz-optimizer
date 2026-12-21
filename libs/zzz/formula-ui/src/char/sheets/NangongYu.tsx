import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as NangongYu from '@genshin-optimizer/zzz/formula/meta/char/NangongYu'
import dm from '@genshin-optimizer/zzz/stats/char/NangongYu'
import { trans } from '../../util'
import { buffFieldFor, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'NangongYu'
const [, ch] = trans('char', key)
const cond = NangongYu.conditionals
const buffField = buffFieldFor(key, NangongYu.buffs)

// --- Core Passive ---
const core: Document[] = [
  {
    type: 'fields',
    fields: [buffField('core_anomProf'), buffField('core_impact')],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('coreBuff', { duration: dm.core.duration }),
      metadata: cond.coreBuff,
      fields: [
        buffField('core_anomBuildup_'),
        buffField('core_dazeInc_'),
        buffField('core_common_dmg_'),
      ],
    },
  },
]

// --- Additional Ability (#418) ---
const ability: Document[] = []

// --- Ultimate (#417) ---
const ultimate: Document[] = []

// --- Mindscapes and precise charging (#416) ---
const preciseCharging: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('preciseCharging'),
      metadata: cond.preciseCharging,
      fields: [buffField('preciseCharging_dazeInc_')],
    },
  },
]
const m1: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('m1Debuff', { duration: dm.m1.duration }),
      metadata: cond.m1Debuff,
      fields: [buffField('m1_resRed_')],
    },
  },
]
const m4: Document[] = [
  {
    type: 'fields',
    fields: [buffField('m4_anomProf'), buffField('m4_anomBuildup_')],
  },
]
const m6: Document[] = [
  {
    type: 'fields',
    fields: [buffField('m6_dazeInc_')],
  },
]

const sheet = createBaseSheet(key, dm, {
  core,
  ability,
  perSkillAbility: {
    basic: { BasicAttackAdorableExplosiveImpact: preciseCharging },
    chain: { UltimateMeteorShower: ultimate },
  },
  m1,
  m4,
  m6,
})

export default sheet
