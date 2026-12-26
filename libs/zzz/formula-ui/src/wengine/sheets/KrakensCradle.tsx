import * as KrakensCradle from '@genshin-optimizer/zzz/formula/meta/wengine/KrakensCradle'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'KrakensCradle'
const [, ch] = trans('wengine', key)
const cond = KrakensCradle.conditionals
const buff = KrakensCradle.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond1'),
      metadata: cond.hpDecreased,
      fields: [fieldForBuff(buff.ice_sheer_dmg_)],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond2'),
      metadata: cond.hpBelow50,
      fields: [fieldForBuff(buff.crit_)],
    },
  },
])
