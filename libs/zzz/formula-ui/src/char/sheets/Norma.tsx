import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Norma } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Norma'
const [, ch] = trans('char', key)
const cond = Norma.conditionals
const buff = Norma.buffs

function buffField(name: keyof typeof buff) {
  return { title: ch(name), fieldRef: buff[name].tag }
}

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

const sheet = createBaseSheet(key, {
  ability,
  m2: [techDivide],
})

export default sheet
