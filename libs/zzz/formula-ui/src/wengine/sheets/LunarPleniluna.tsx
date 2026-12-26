import * as LunarPleniluna from '@genshin-optimizer/zzz/formula/meta/wengine/LunarPleniluna'
import { trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'LunarPleniluna'
const [, ch] = trans('wengine', key)
const buff = LunarPleniluna.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [
      {
        title: ch('basic_dash_dodgeCounter_dmg_'),
        fieldRef: buff.basic_dash_dodgeCounter_dmg_.tag,
      },
    ],
  },
])
