import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Sunbringer from '@genshin-optimizer/zzz/formula/meta/char/Sunbringer'
import dm from '@genshin-optimizer/zzz/stats/char/Sunbringer'
import { trans } from '../../util'
import { buffFieldFor, createBaseSheet, fieldForBuff } from '../sheetUtil'
import {
  sunbringerEmberburstField,
  sunbringerEmberburstUsesPerAbility,
  sunbringerM4Documents,
  sunbringerMaimDocuments,
} from '../sunbringerEmberburst'

const key: CharacterKey = 'Sunbringer'
const [, ch] = trans('char', key)
const cond = Sunbringer.conditionals
const buff = Sunbringer.buffs
const buffField = buffFieldFor(key, buff)

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: sunbringerEmberburstUsesPerAbility,
  core: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.core_initial_crit_),
        fieldForBuff(buff.core_defensiveAssist_dazeInc_),
        buffField('core_assistFollowUp_gashBuildup_'),
        buffField('core_assistFollowUp_dmg_'),
        sunbringerEmberburstField,
      ],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('eternalDay'),
        metadata: cond.eternalDay,
        fields: [
          fieldForBuff(buff.core_crit_),
          fieldForBuff(buff.core_defIgn_),
        ],
      },
    },
    ...sunbringerMaimDocuments,
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('allWishesUnited'),
        metadata: cond.allWishesUnited,
        fields: [fieldForBuff(buff.ability_laceration_dmg_)],
      },
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m1_gashBuildup_),
        fieldForBuff(buff.m1_fire_resIgn_),
      ],
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m4_common_dmg_)],
    },
    ...sunbringerM4Documents,
  ],
  m6: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m6_defIgn_)],
    },
  ],
})

export default sheet
