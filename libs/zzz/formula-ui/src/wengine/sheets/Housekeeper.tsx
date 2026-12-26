import * as Housekeeper from '@genshin-optimizer/zzz/formula/meta/wengine/Housekeeper'
import dm from '@genshin-optimizer/zzz/stats/wengine/Housekeeper'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'Housekeeper'
const [, ch] = trans('wengine', key)
const cond = Housekeeper.conditionals
const buff = Housekeeper.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond1'),
      metadata: cond.offField,
      fields: [fieldForBuff(buff.enerRegen)],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond2'),
      metadata: cond.exSpecialHits,
      fields: [fieldForBuff(buff.physical_dmg_), durationField(dm.duration)],
    },
  },
])
