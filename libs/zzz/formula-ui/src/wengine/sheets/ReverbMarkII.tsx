import * as ReverbMarkII from '@genshin-optimizer/zzz/formula/meta/wengine/ReverbMarkII'
import dm from '@genshin-optimizer/zzz/stats/wengine/ReverbMarkII'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'ReverbMarkII'
const [, ch] = trans('wengine', key)
const cond = ReverbMarkII.conditionals
const buff = ReverbMarkII.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.exSpecialOrChainUsed,
      fields: [
        fieldForBuff(buff.anomMas),
        fieldForBuff(buff.anomProf),
        durationField(dm.duration),
      ],
    },
  },
])
