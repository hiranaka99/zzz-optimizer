import * as TheBrimstone from '@genshin-optimizer/zzz/formula/meta/wengine/TheBrimstone'
import dm from '@genshin-optimizer/zzz/stats/wengine/TheBrimstone'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'TheBrimstone'
const [, ch] = trans('wengine', key)
const cond = TheBrimstone.conditionals
const buff = TheBrimstone.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.hit_basic_dash_dodge,
      fields: [fieldForBuff(buff.cond_atk_), durationField(dm.duration)],
    },
  },
])
