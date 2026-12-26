import * as MagneticStormAlpha from '@genshin-optimizer/zzz/formula/meta/wengine/MagneticStormAlpha'
import dm from '@genshin-optimizer/zzz/stats/wengine/MagneticStormAlpha'
import { cooldownField, durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'MagneticStormAlpha'
const [, ch] = trans('wengine', key)
const cond = MagneticStormAlpha.conditionals
const buff = MagneticStormAlpha.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.anomalyBuildupIncreased,
      fields: [
        fieldForBuff(buff.anomMas),
        durationField(dm.duration),
        cooldownField(dm.cooldown),
      ],
    },
  },
])
