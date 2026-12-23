import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Billy from '@genshin-optimizer/zzz/formula/meta/char/Billy'
import dm from '@genshin-optimizer/zzz/stats/char/Billy'
import { st, trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Billy'
const [, ch] = trans('char', key)
const cond = Billy.conditionals
const buff = Billy.buffs

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('crouchingShot'),
        metadata: cond.crouchingShot,
        fields: [
          {
            title: ch('core_common_dmg_'),
            fieldRef: buff.core_common_dmg_.tag,
          },
        ],
      },
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: st('uponLaunch.1', { val1: '$t(skills.chain)' }),
        metadata: cond.ult_dmg_stacks,
        fields: [fieldForBuff(buff.ability_ult_dmg_)],
      },
    },
  ],
  m2: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m2_dodgeCounter_dmg_)],
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: (_, value) => ch(`m4_proximity.${value}`),
        metadata: cond.m4_proximity,
        fields: [fieldForBuff(buff.m4_exSpecial_crit_)],
      },
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m6Cond'),
        metadata: cond.m6_stacks,
        fields: [fieldForBuff(buff.m6_common_dmg_)],
      },
    },
  ],
})

export default sheet
