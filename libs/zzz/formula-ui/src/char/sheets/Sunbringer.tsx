import { ImgIcon } from '@genshin-optimizer/common/ui'
import { commonDefIcon } from '@genshin-optimizer/zzz/assets'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Sunbringer } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'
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

const sheet = createBaseSheet(key, {
  perSkillAbility: sunbringerEmberburstUsesPerAbility,
  core: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.core_initial_crit_),
        fieldForBuff(buff.core_defensiveAssist_dazeInc_),
        fieldForBuff(buff.core_assistFollowUp_gashBuildup_),
        fieldForBuff(buff.core_assistFollowUp_dmg_),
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
    {
      type: 'text',
      header: {
        icon: <ImgIcon src={commonDefIcon('coreFlat')} size={1.5} />,
        text: ch('emberburst_dmg'),
      },
      text: ch('emberburstDesc'),
    },
    {
      type: 'fields',
      fields: [sunbringerEmberburstField],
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
