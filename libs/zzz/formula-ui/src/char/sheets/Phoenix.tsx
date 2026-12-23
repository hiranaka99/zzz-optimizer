import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Phoenix from '@genshin-optimizer/zzz/formula/meta/char/Phoenix'
import dm from '@genshin-optimizer/zzz/stats/char/Phoenix'
import { trans } from '../../util'
import {
  abloomDmgDocument,
  buffFieldFor,
  createBaseSheet,
  fieldForBuff,
} from '../sheetUtil'

const key: CharacterKey = 'Phoenix'
const [, ch] = trans('char', key)
const cond = Phoenix.conditionals
const buff = Phoenix.buffs
const buffField = buffFieldFor(key, buff)
const formula = Phoenix.formulas

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    basic: {
      BasicAttackPurifyingFlame: [
        {
          type: 'conditional',
          conditional: {
            label: ch('basicAbloom'),
            metadata: cond.basicAbloom,
            fields: [
              buffField('basic_abloom_anom_mv_mult_'),
              buffField('basic_abloom_anom_crit_dmg_'),
            ],
          },
        },
        abloomDmgDocument(key, formula.basicAbloomDmg),
      ],
    },
    chain: {
      SoulSearchingBlaze: [
        {
          type: 'fields',
          fields: [
            {
              title: ch('soulSearchingBlaze_heal'),
              fieldRef: formula.soulSearchingBlaze_heal.tag,
            },
          ],
        },
        { type: 'text', text: ch('soulSearchingBlaze_healNote') },
        {
          type: 'conditional',
          conditional: {
            label: ch('ultAbloom'),
            metadata: cond.ultAbloom,
            fields: [
              buffField('ult_abloom_anom_mv_mult_'),
              buffField('ult_abloom_anom_crit_dmg_'),
            ],
          },
        },
        abloomDmgDocument(key, formula.ultAbloomDmg),
      ],
    },
  },
  core: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.core_anomProf)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('sear'),
        metadata: cond.sear,
        fields: [
          fieldForBuff(buff.core_anom_crit_),
          fieldForBuff(buff.core_anom_crit_dmg_),
        ],
      },
    },
    {
      type: 'fields',
      fields: [
        { title: ch('core_dmg'), fieldRef: formula.core_dmg.tag },
        { title: ch('rebirth_heal'), fieldRef: formula.rebirth_heal.tag },
      ],
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('sear'),
        metadata: cond.sear,
        fields: [fieldForBuff(buff.ability_anom_crit_dmg_)],
      },
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('sear'),
        metadata: cond.sear,
        fields: [fieldForBuff(buff.m1_anom_crit_dmg_)],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('sear'),
        metadata: cond.sear,
        fields: [fieldForBuff(buff.m2_common_dmg_)],
      },
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m4Abloom'),
        metadata: cond.m4Abloom,
        fields: [buffField('m4_abloom_anom_mv_mult_')],
      },
    },
    abloomDmgDocument(key, formula.m4AbloomDmg),
  ],
  m6: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m6_resIgn_),
        fieldForBuff(buff.m6_abloom_defIgn_),
      ],
    },
  ],
})

export default sheet
