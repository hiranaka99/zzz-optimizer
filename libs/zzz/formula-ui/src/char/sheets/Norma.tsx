import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Norma from '@genshin-optimizer/zzz/formula/meta/char/Norma'
import dm from '@genshin-optimizer/zzz/stats/char/Norma'
import { trans } from '../../util'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Norma'
const [, ch] = trans('char', key)
const cond = Norma.conditionals
const buff = Norma.buffs
const formula = Norma.formulas

// Additional Ability and M2
const techDivide: Document = {
  type: 'conditional',
  conditional: {
    label: ch('techDivide'),
    badge: (_, stacks) => stacks || null,
    metadata: cond.techDivide,
    fields: [agentField(buff.ability_stun_)],
  },
}
const ability: Document[] = [
  techDivide,
  {
    type: 'conditional',
    conditional: {
      label: ch('enNahBarrage'),
      metadata: cond.enNahBarrage,
      fields: [
        agentField(buff.ability_atk),
        agentField(buff.ability_common_dmg_),
      ],
    },
  },
]

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'fields',
      fields: [
        agentField(buff.core_crit_dmg_),
        agentField(buff.core_dazeInc_),
        agentField(buff.core_atk),
      ],
    },
  ],
  ability,
  m2: [techDivide],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('warheadHit'),
        metadata: cond.warheadHit,
        fields: [agentField(buff.m1_resRed_)],
      },
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [
        agentField(buff.m6_ap_dazeInc_),
        agentField(buff.m6_he_dmg_),
        agentField(formula.m6_dmg),
      ],
    },
  ],
})

export default sheet
