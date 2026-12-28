import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Cissia from '@genshin-optimizer/zzz/formula/meta/char/Cissia'
import dm from '@genshin-optimizer/zzz/stats/char/Cissia'
import { trans } from '../../util'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Cissia'
const [, ch] = trans('char', key)
const buff = Cissia.buffs
const cond = Cissia.conditionals
const corrodeBone: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('corrodeBone'),
      badge: (_, stacks) => stacks || null,
      metadata: cond.corrodeBone,
      fields: [agentField(buff.corrodeBone_crit_)],
    },
  },
]
/** Mindscapes 4 and 6 trigger Corrode Bones that deal no Daze */
const extraCorrodeBoneNote: Document = {
  type: 'text',
  text: ch('extraCorrodeBoneNote'),
}
/** The one Venom setting, repeated in each section it turns buffs on in */
const venom = (...buffs: (keyof typeof buff)[]): Document[] => [
  {
    type: 'conditional',
    conditional: {
      label: ch('venom', { duration: dm.core.duration }),
      metadata: cond.venom,
      fields: buffs.map((name) => agentField(buff[name])),
    },
  },
]
const ultimate: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: ch('etherVeil'),
      metadata: cond.etherVeil,
      fields: [agentField(buff.etherVeil_crit_dmg_)],
    },
  },
]

const sheet = createBaseSheet(key, dm, {
  core: [
    ...venom('core_electric_defIgn_'),
    {
      type: 'fields',
      fields: [
        agentField(buff.core_corrodeBone_addlMult_),
        agentField(buff.core_corrodeBone_dazeInc_),
      ],
    },
  ],
  ability: venom('ability_crit_dmg_', 'ability_self_crit_dmg_'),
  perSkillAbility: {
    basic: { CorrodeBone: corrodeBone },
    chain: { UltimateOphidiophobia: ultimate },
  },
  m1: [
    ...venom('m1_electric_resIgn_'),
    {
      type: 'fields',
      fields: [agentField(buff.m1_corrodeBone_electric_resIgn_)],
    },
  ],
  m2: [{ type: 'fields', fields: [agentField(buff.m2_serpentsKiss_dmg_)] }],
  m4: [extraCorrodeBoneNote],
  m6: [extraCorrodeBoneNote],
})

export default sheet
