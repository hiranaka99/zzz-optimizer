import * as BoxCutter from '@genshin-optimizer/zzz/formula/meta/wengine/BoxCutter'
import dm from '@genshin-optimizer/zzz/stats/wengine/BoxCutter'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'BoxCutter'
const [, ch] = trans('wengine', key)
const cond = BoxCutter.conditionals
const buff = BoxCutter.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.launchedAftershock,
      fields: [
        fieldForBuff(buff.physical_dmg_),
        fieldForBuff(buff.daze_),
        durationField(dm.duration),
      ],
    },
  },
])
