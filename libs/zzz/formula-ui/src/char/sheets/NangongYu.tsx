import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as NangongYu from '@genshin-optimizer/zzz/formula/meta/char/NangongYu'
import dm from '@genshin-optimizer/zzz/stats/char/NangongYu'
import { trans } from '../../util'
import { enemyDisorderDocuments } from '../anomalyDocuments'
import { abloomDmgDocument, agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'NangongYu'
const [, ch] = trans('char', key)
const buff = NangongYu.buffs
const cond = NangongYu.conditionals
const formula = NangongYu.formulas

// Core Passive and M2
const vibrato: Document = {
  type: 'conditional',
  conditional: {
    label: ch('vibratoStacks'),
    badge: (_, stacks) => stacks || null,
    metadata: cond.vibratoStacks,
    fields: [agentField(buff.vibrato_abloom_anom_mv_mult_)],
  },
}
const core: Document[] = [
  {
    type: 'fields',
    fields: [agentField(buff.core_anomProf), agentField(buff.core_impact)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('coreBuff', { duration: dm.core.duration }),
      metadata: cond.coreBuff,
      fields: [
        agentField(buff.core_anomBuildup_),
        agentField(buff.core_dazeInc_),
        agentField(buff.core_common_dmg_),
      ],
    },
  },
  vibrato,
  abloomDmgDocument(formula.vibratoAbloomDmg),
]

// Additional Ability and M2
const misstep: Document = {
  type: 'conditional',
  conditional: {
    label: ch('misstep'),
    metadata: cond.misstep,
    fields: [agentField(buff.ability_stun_)],
  },
}
const polarityDisorder = enemyDisorderDocuments(
  ch('polarityDisorder_dmg'),
  formula.polarityDisorder_dmg.tag,
  key
)
const ability: Document[] = [
  {
    type: 'fields',
    fields: [
      agentField(buff.ability_anomBuildup_),
      agentField(buff.ability_chain_anomBuildup_),
    ],
  },
  misstep,
  ...polarityDisorder,
]

const ultimate: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('etherVeil', dm.etherVeil),
      metadata: cond.etherVeil,
      fields: [agentField(buff.etherVeil_atk)],
    },
  },
]

// Basic Attack: Adorable Explosive Impact
const preciseCharging: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('preciseCharging'),
      metadata: cond.preciseCharging,
      fields: [agentField(buff.preciseCharging_dazeInc_)],
    },
  },
]

const m1: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('m1Debuff', { duration: dm.m1.duration }),
      metadata: cond.m1Debuff,
      fields: [agentField(buff.m1_resRed_)],
    },
  },
]
const m4: Document[] = [
  {
    type: 'fields',
    fields: [agentField(buff.m4_anomProf), agentField(buff.m4_anomBuildup_)],
  },
]
const m6: Document[] = [
  {
    type: 'fields',
    fields: [agentField(buff.m6_dazeInc_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('vibratoModifiedStacks'),
      badge: (_, stacks) => stacks || null,
      metadata: cond.vibratoModifiedStacks,
      fields: [agentField(buff.vibratoModified_abloom_anom_mv_mult_)],
    },
  },
  abloomDmgDocument(formula.vibratoModifiedAbloomDmg),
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
