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

// --- Additional Ability (and M2) ---
const misstep: Document = {
  type: 'conditional',
  conditional: {
    label: ch('misstep'),
    metadata: cond.misstep,
    fields: [buffField('ability_stun_')],
  },
}
const ability: Document[] = [
  {
    type: 'fields',
    fields: [
      buffField('ability_anomBuildup_'),
      buffField('ability_chain_anomBuildup_'),
    ],
  },
  misstep,
]

// --- Ultimate (#417) ---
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

const sheet = createBaseSheet(key, dm, {
  core,
  ability,
  perSkillAbility: {
    chain: { UltimateMeteorShower: ultimate },
  },
  // M2 raises Misstep's Stun DMG Multiplier
  m2: [misstep],
  // Mindscapes (#416)
})

export default sheet
