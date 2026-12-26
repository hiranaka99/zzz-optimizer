import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/MagneticStormAlpha'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'MagneticStormAlpha'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { anomalyBuildupIncreased } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'anomMas',
    ownBuff.combat.anomMas.add(
      gate(anomalyBuildupIncreased.ifOn(subscript(phase, dm.anomMas)))
    )
  )
)
export default sheet
