import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/RadiowaveJourney'
import { allNumConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'RadiowaveJourney'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { launchingChainOrUlt } = allNumConditionals(key, true, 0, dm.maxStacks)

const sheet = registerWengine(
  key,

  buff(
    'launchingChainOrUlt_sheerForce',
    ownBuff.combat.sheerForce.add(
      gate(prod(launchingChainOrUlt, subscript(phase, dm.sheerForce)))
    )
  )
)
export default sheet
