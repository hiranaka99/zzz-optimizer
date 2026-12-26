import * as TheRestrained from '@genshin-optimizer/zzz/formula/meta/wengine/TheRestrained'
import dm from '@genshin-optimizer/zzz/stats/wengine/TheRestrained'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'TheRestrained'
const [, ch] = trans('wengine', key)
const cond = TheRestrained.conditionals
const buff = TheRestrained.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.dmg_daze_,
      fields: [
        fieldForBuff(buff.basic_dmg_),
        fieldForBuff(buff.basic_daze_),
        durationField(dm.duration),
      ],
    },
  },
])
