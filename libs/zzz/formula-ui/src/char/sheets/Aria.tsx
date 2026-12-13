import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Aria } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Aria'
const [, ch] = trans('char', key)

const sheet = createBaseSheet(key, {
  perSkillAbility: {
    basic: {
      BasicAttackPerfectPitch: [{ type: 'text', text: ch('coordinatedHit') }],
    },
  },
  m6: [
    {
      type: 'fields',
      fields: [
        { title: ch('m6_ether_dmg_'), fieldRef: Aria.buffs.m6_ether_dmg_.tag },
      ],
    },
  ],
})

export default sheet
