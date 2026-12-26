import * as VortexHatchet from '@genshin-optimizer/zzz/formula/meta/wengine/VortexHatchet'
import dm from '@genshin-optimizer/zzz/stats/wengine/VortexHatchet'
import { cooldownField, durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'VortexHatchet'
const [, ch] = trans('wengine', key)
const cond = VortexHatchet.conditionals
const buff = VortexHatchet.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.entering,
      fields: [
        fieldForBuff(buff.cond_impact_),
        durationField(dm.duration),
        cooldownField(dm.cooldown),
      ],
    },
  },
])
