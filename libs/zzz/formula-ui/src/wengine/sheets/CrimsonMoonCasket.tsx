import * as CrimsonMoonCasket from '@genshin-optimizer/zzz/formula/meta/wengine/CrimsonMoonCasket'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'CrimsonMoonCasket'
const [, ch] = trans('wengine', key)
const cond = CrimsonMoonCasket.conditionals
const buff = CrimsonMoonCasket.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [
      fieldForBuff(buff.passive_crit_),
      fieldForBuff(buff.passive_wind_resIgn_),
    ],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('windExSpecialUsed'),
      metadata: cond.windExSpecialUsed,
      fields: [
        fieldForBuff(buff.cond_dazeInc_),
        fieldForBuff(buff.cond_common_dmg_),
      ],
    },
  },
])
