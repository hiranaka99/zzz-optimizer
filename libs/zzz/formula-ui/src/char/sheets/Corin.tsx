import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Corin from '@genshin-optimizer/zzz/formula/meta/char/Corin'
import dm from '@genshin-optimizer/zzz/stats/char/Corin'
import { st, trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Corin'
const [, ch] = trans('char', key)
const cond = Corin.conditionals
const buff = Corin.buffs

const sheet = createBaseSheet(key, dm, {
  // TODO: Add missing text for some hits
  core: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('core_common_dmg_'),
          fieldRef: buff.core_common_dmg_.tag,
        },
        {
          title: ch('core_dodgeCounter_common_dmg_'),
          fieldRef: buff.core_dodgeCounter_common_dmg_.tag,
        },
        {
          title: ch('core_quickAssist_common_dmg_'),
          fieldRef: buff.core_quickAssist_common_dmg_.tag,
        },
        {
          title: ch('core_assistFollowUp_common_dmg_'),
          fieldRef: buff.core_assistFollowUp_common_dmg_.tag,
        },
      ],
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.ability_common_dmg_)],
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: st('uponHit.2', {
          val1: '$t(skills.chain)',
          val2: '$t(skills.ult)',
        }),
        metadata: cond.chain_ult_hit,
        fields: [fieldForBuff(buff.m1_common_dmg_)],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: st('uponHit.3', {
          val1: '$t(skills.exSpecial)',
          val2: '$t(skills.chain)',
          val3: '$t(skills.ult)',
        }),
        metadata: cond.exSpecial_chain_ult_hits,
        fields: [fieldForBuff(buff.m2_physical_resRed_)],
      },
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m6Cond'),
        metadata: cond.charge,
        fields: [
          {
            title: ch('m6_detonation_addlMult_'),
            fieldRef: buff.m6_detonation_addlMult_.tag,
          },
        ],
      },
    },
  ],
})

export default sheet
