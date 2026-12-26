import * as BashfulDemon from '@genshin-optimizer/zzz/formula/meta/wengine/BashfulDemon'
import dm from '@genshin-optimizer/zzz/stats/wengine/BashfulDemon'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'BashfulDemon'
const [, ch] = trans('wengine', key)
const cond = BashfulDemon.conditionals
const buff = BashfulDemon.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_ice_dmg_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.launch_ex_attack,
      fields: [fieldForBuff(buff.team_atk_), durationField(dm.duration)],
    },
  },
])
