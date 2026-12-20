import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Norma from '@genshin-optimizer/zzz/formula/meta/char/Norma'
import dm from '@genshin-optimizer/zzz/stats/char/Norma'
import { trans } from '../../util'
import { buffFieldFor, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Norma'
const [, ch] = trans('char', key)
const cond = Norma.conditionals
const buff = Norma.buffs
const formula = Norma.formulas

const buffField = buffFieldFor(key, buff)

// --- Additional Ability (and M2) ---
const techDivide: Document = {
  type: 'conditional',
  conditional: {
    label: ch('techDivide'),
    badge: (_, stacks) => stacks || null,
    metadata: cond.techDivide,
    fields: [buffField('ability_stun_')],
  },
}
const ability: Document[] = [
  techDivide,
  {
    type: 'conditional',
    conditional: {
      label: ch('enNahBarrage'),
      metadata: cond.enNahBarrage,
      fields: [buffField('ability_atk'), buffField('ability_common_dmg_')],
    },
  },
]

const sheet = createBaseSheet(key, dm, {
  // Core Passive
  core: [
    {
      type: 'fields',
      fields: [
        buffField('core_crit_dmg_'),
        buffField('core_dazeInc_'),
        buffField('core_atk'),
      ],
    },
  ],
  // Additional Ability
  ability,
  m2: [techDivide],
  // Mindscapes 1 and 6
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('warheadHit'),
        metadata: cond.warheadHit,
        fields: [buffField('m1_resRed_')],
      },
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [
        buffField('m6_ap_dazeInc_'),
        buffField('m6_he_dmg_'),
        { title: ch('m6_dmg'), fieldRef: formula.m6_dmg.tag },
      ],
    },
  ],
})

export default sheet
