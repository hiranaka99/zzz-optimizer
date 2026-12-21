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
  ability,
  perSkillAbility: { chain: { UltimateOphidiophobia: ultimate } },
})

export default sheet
