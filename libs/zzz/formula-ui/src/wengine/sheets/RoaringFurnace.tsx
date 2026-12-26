import * as RoaringFurnace from '@genshin-optimizer/zzz/formula/meta/wengine/RoaringFurnace'
import dm from '@genshin-optimizer/zzz/stats/wengine/RoaringFurnace'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'RoaringFurnace'
const [, ch] = trans('wengine', key)
const cond = RoaringFurnace.conditionals
const buff = RoaringFurnace.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [
      {
        title: ch('exSpecial_chain_ult_dazeInc_'),
        fieldRef: buff.exSpecial_chain_ult_dazeInc_.tag,
      },
    ],
  },
  {
    type: 'conditional',
    conditional: {
      metadata: cond.chainOrUlt,
      label: ch('cond'),
      fields: [
        fieldForBuff(buff.team_chainOrUlt_common_dmg_),
        durationField(dm.duration),
      ],
    },
  },
])
