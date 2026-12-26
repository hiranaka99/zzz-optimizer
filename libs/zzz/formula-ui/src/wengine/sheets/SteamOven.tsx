import * as SteamOven from '@genshin-optimizer/zzz/formula/meta/wengine/SteamOven'
import dm from '@genshin-optimizer/zzz/stats/wengine/SteamOven'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'SteamOven'
const [, ch] = trans('wengine', key)
const cond = SteamOven.conditionals
const buff = SteamOven.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.stacks,
      fields: [fieldForBuff(buff.cond_impact_), durationField(dm.duration)],
    },
  },
])
