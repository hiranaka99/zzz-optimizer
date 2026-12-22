import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Promeia from '@genshin-optimizer/zzz/formula/meta/char/Promeia'
import dm from '@genshin-optimizer/zzz/stats/char/Promeia'
import { trans } from '../../util'
import {
  abloomDmgDocument,
  buffFieldFor,
  createBaseSheet,
  fieldForBuff,
} from '../sheetUtil'

const key: CharacterKey = 'Promeia'
const [, ch] = trans('char', key)
const cond = Promeia.conditionals
const { buffs, formulas } = Promeia
const buffField = buffFieldFor(key, buffs)

/** The one Presumption of Guilt setting, shown in each section it affects */
const presumptionOfGuilt = (
  buff: Parameters<typeof buffField>[0]
): Document => ({
  type: 'conditional',
  conditional: {
    label: ch('presumptionOfGuilt', { duration: dm.ability.guilt_duration }),
    metadata: cond.presumptionOfGuilt,
    fields: [buffField(buff)],
  },
})

/** One Abloom setting with a multiplier it turns on */
const abloomSetting = (
  name:
    | 'mercilessJudgmentAbloom'
    | 'hangingJudgmentAbloom'
    | 'glaciatingImpalementAbloom',
  multiplier: Parameters<typeof fieldForBuff>[0]
): Document => ({
  type: 'conditional',
  conditional: {
    label: ch(name),
    metadata: cond[name],
    fields: [fieldForBuff(multiplier)],
  },
})

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    chain: {
      ChainAttackHangingJudgment: [
        abloomSetting(
          'hangingJudgmentAbloom',
          buffs.hangingJudgment_abloom_anom_mv_mult_
        ),
        abloomDmgDocument(key, formulas.hangingJudgmentAbloomDmg),
      ],
      UltimateGlaciatingImpalement: [
        abloomSetting(
          'glaciatingImpalementAbloom',
          buffs.glaciatingImpalement_abloom_anom_mv_mult_
        ),
        abloomDmgDocument(key, formulas.glaciatingImpalementAbloomDmg),
      ],
    },
  },
  core: [
    {
      type: 'fields',
      fields: [buffField('core_anomProf'), buffField('core_abloom_buff_')],
    },
    abloomSetting(
      'mercilessJudgmentAbloom',
      buffs.mercilessJudgment_abloom_anom_mv_mult_
    ),
    abloomDmgDocument(key, formulas.mercilessJudgmentAbloomDmg),
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('exSpecialUsed', {
          duration: dm.ability.anomBuildup_duration,
        }),
        metadata: cond.exSpecialUsed,
        fields: [buffField('ability_ice_anomBuildup_')],
      },
    },
    presumptionOfGuilt('ability_abloom_defIgn_'),
  ],
  m1: [presumptionOfGuilt('m1_abloom_defIgn_')],
  m2: [
    { type: 'fields', fields: [buffField('m2_anomProf')] },
    abloomSetting(
      'mercilessJudgmentAbloom',
      buffs.m2_mercilessJudgment_abloom_anom_mv_mult_
    ),
  ],
  m6: [
    abloomSetting('mercilessJudgmentAbloom', buffs.m6_abloom_anom_mv_mult_),
    abloomDmgDocument(key, formulas.promeiaM6AbloomDmg),
    { type: 'fields', fields: [buffField('m6_resIgn_')] },
  ],
})

export default sheet
