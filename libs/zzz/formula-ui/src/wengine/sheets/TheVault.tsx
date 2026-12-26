import * as TheVault from '@genshin-optimizer/zzz/formula/meta/wengine/TheVault'
import dm from '@genshin-optimizer/zzz/stats/wengine/TheVault'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'TheVault'
const [, ch] = trans('wengine', key)
const cond = TheVault.conditionals
const buff = TheVault.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.ether_hit,
      fields: [
        fieldForBuff(buff.cond_dmg_),
        fieldForBuff(buff.cond_enerRegen),
        durationField(dm.duration),
      ],
    },
  },
])
