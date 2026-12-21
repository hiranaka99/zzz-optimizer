import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Cissia from '@genshin-optimizer/zzz/formula/meta/char/Cissia'
import dm from '@genshin-optimizer/zzz/stats/char/Cissia'
import { trans } from '../../util'
import { buffFieldFor, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Cissia'
const [, ch] = trans('char', key)
const cond = Cissia.conditionals
const buffField = buffFieldFor(key, Cissia.buffs)

// --- Corrode Bone ---
const corrodeBone: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('corrodeBone'),
      badge: (_, stacks) => stacks || null,
      metadata: cond.corrodeBone,
      fields: [buffField('corrodeBone_crit_')],
    },
  },
]
/** Mindscapes 4 and 6 trigger Corrode Bones that deal no Daze */
const extraCorrodeBoneNote: Document = {
  type: 'text',
  text: ch('extraCorrodeBoneNote'),
}

// --- Additional Ability ---
const ability: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('venom', { duration: dm.ability.duration }),
      metadata: cond.venom,
      fields: [
        buffField('ability_crit_dmg_'),
        buffField('ability_self_crit_dmg_'),
      ],
    },
  },
]

// --- Ultimate ---
const ultimate: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('etherVeil'),
      metadata: cond.etherVeil,
      fields: [buffField('etherVeil_crit_dmg_')],
    },
  },
]

const sheet = createBaseSheet(key, dm, {
  // Core Passive
  core: [
    {
      type: 'fields',
      fields: [
        buffField('core_corrodeBone_addlMult_'),
        buffField('core_corrodeBone_dazeInc_'),
      ],
    },
  ],
  ability,
  perSkillAbility: {
    basic: { CorrodeBone: corrodeBone },
    chain: { UltimateOphidiophobia: ultimate },
  },
  // Mindscapes
  m1: [
    {
      type: 'fields',
      fields: [buffField('m1_corrodeBone_electric_resIgn_')],
    },
  ],
  m2: [{ type: 'fields', fields: [buffField('m2_serpentsKiss_dmg_')] }],
  m4: [extraCorrodeBoneNote],
  m6: [extraCorrodeBoneNote],
})

export default sheet
