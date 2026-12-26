import * as KaboomTheCannon from '@genshin-optimizer/zzz/formula/meta/wengine/KaboomTheCannon'
import dm from '@genshin-optimizer/zzz/stats/wengine/KaboomTheCannon'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'KaboomTheCannon'
const [, ch] = trans('wengine', key)
const cond = KaboomTheCannon.conditionals
const buff = KaboomTheCannon.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.allyHitsEnemy,
      fields: [fieldForBuff(buff.atk_), durationField(dm.duration)],
    },
  },
])
