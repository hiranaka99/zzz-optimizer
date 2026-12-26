import * as IceJadeTeapot from '@genshin-optimizer/zzz/formula/meta/wengine/IceJadeTeapot'
import dm from '@genshin-optimizer/zzz/stats/wengine/IceJadeTeapot'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'IceJadeTeapot'
const [, ch] = trans('wengine', key)
const cond = IceJadeTeapot.conditionals
const buff = IceJadeTeapot.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.teariffic,
      fields: [
        fieldForBuff(buff.impact_),
        durationField(dm.duration),
        fieldForBuff(buff.common_dmg_),
        durationField(dm.teamBuffDuration),
      ],
    },
  },
])
