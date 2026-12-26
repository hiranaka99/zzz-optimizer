import * as RainforestGourmet from '@genshin-optimizer/zzz/formula/meta/wengine/RainforestGourmet'
import dm from '@genshin-optimizer/zzz/stats/wengine/RainforestGourmet'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'RainforestGourmet'
const [, ch] = trans('wengine', key)
const cond = RainforestGourmet.conditionals
const buff = RainforestGourmet.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.energyConsumed,
      fields: [fieldForBuff(buff.atk_), durationField(dm.duration)],
    },
  },
])
