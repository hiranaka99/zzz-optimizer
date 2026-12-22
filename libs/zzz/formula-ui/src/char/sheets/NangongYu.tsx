import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as NangongYu from '@genshin-optimizer/zzz/formula/meta/char/NangongYu'
import dm from '@genshin-optimizer/zzz/stats/char/NangongYu'
import { trans } from '../../util'
import { enemyAnomalyDocument } from '../anomalyDocuments'
import { abloomDmgDocument, buffFieldFor, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'NangongYu'
const [, ch] = trans('char', key)
const cond = NangongYu.conditionals
const formula = NangongYu.formulas
const buffField = buffFieldFor(key, NangongYu.buffs)

// --- Core Passive (and M2) ---
const vibrato: Document = {
  type: 'conditional',
  conditional: {
    label: ch('vibratoStacks'),
    badge: (_, stacks) => stacks || null,
    metadata: cond.vibratoStacks,
    fields: [buffField('vibrato_abloom_anom_mv_mult_')],
  },
}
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
  vibrato,
  abloomDmgDocument(key, formula.vibratoAbloomDmg),
]

// --- Additional Ability (and M2) ---
const misstep: Document = {
  type: 'conditional',
  conditional: {
    label: ch('misstep'),
    metadata: cond.misstep,
    fields: [buffField('ability_stun_')],
  },
}
/** Under the Anomaly on the enemy that it follows */
const polarityDisorder: Document[] = [
  enemyAnomalyDocument,
  {
    type: 'fields',
    fields: [
      {
        title: ch('polarityDisorder_dmg'),
        fieldRef: NangongYu.formulas.polarityDisorder_dmg.tag,
      },
    ],
  },
]
const ability: Document[] = [
  {
    type: 'fields',
    fields: [
      buffField('ability_anomBuildup_'),
      buffField('ability_chain_anomBuildup_'),
    ],
  },
  misstep,
  ...polarityDisorder,
]

// --- Ultimate ---
const ultimate: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('etherVeil', dm.etherVeil),
      metadata: cond.etherVeil,
      fields: [buffField('etherVeil_atk')],
    },
  },
]

// --- Basic Attack: Adorable Explosive Impact ---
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

// --- Mindscapes ---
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
  {
    type: 'conditional',
    conditional: {
      label: ch('vibratoModifiedStacks'),
      badge: (_, stacks) => stacks || null,
      metadata: cond.vibratoModifiedStacks,
      fields: [buffField('vibratoModified_abloom_anom_mv_mult_')],
    },
  },
  abloomDmgDocument(key, formula.vibratoModifiedAbloomDmg),
]

const sheet = createBaseSheet(key, dm, {
  core,
  ability,
  perSkillAbility: {
    basic: { BasicAttackAdorableExplosiveImpact: preciseCharging },
    chain: { UltimateMeteorShower: ultimate },
  },
  m1,
  // M2 raises Vibrato's stack bonus and Misstep's Stun DMG Multiplier, and lets
  // a squad Chain Attack trigger Polarity Disorder
  m2: [vibrato, misstep, ...polarityDisorder],
  m4,
  m6,
})

export default sheet
