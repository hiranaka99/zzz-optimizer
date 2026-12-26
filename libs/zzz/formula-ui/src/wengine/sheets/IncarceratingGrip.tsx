import * as IncarceratingGrip from '@genshin-optimizer/zzz/formula/meta/wengine/IncarceratingGrip'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'IncarceratingGrip'
const [, ch] = trans('wengine', key)
const cond = IncarceratingGrip.conditionals
const buff = IncarceratingGrip.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_crit_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('basicHits'),
      metadata: cond.basicHits,
      fields: [
        fieldForBuff(buff.cond_atk_),
        fieldForBuff(buff.cond_wind_resIgn_),
      ],
    },
  },
])
