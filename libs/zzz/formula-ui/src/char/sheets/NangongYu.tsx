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
  // Mindscapes (#416)
})

export default sheet
