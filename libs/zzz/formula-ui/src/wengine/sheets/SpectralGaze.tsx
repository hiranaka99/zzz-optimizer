import * as SpectralGaze from '@genshin-optimizer/zzz/formula/meta/wengine/SpectralGaze'
import dm from '@genshin-optimizer/zzz/stats/wengine/SpectralGaze'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'SpectralGaze'
const [, ch] = trans('wengine', key)
const cond = SpectralGaze.conditionals
const buff = SpectralGaze.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond1'),
      metadata: cond.hit_aftershock_electric,
      fields: [fieldForBuff(buff.cond_defRed_), durationField(dm.duration1)],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond2'),
      metadata: cond.spiritLock,
      fields: [fieldForBuff(buff.cond_impact_), durationField(dm.duration2)],
    },
  },
])
