import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/ElegantVanity'
import { allNumConditionals, own, teamBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'ElegantVanity'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { consumed25Energy } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'common_dmg_',
    teamBuff.combat.common_dmg_.addOnce(
      key,
      gate(prod(consumed25Energy, subscript(phase, dm.common_dmg_)))
    )
  )
)
export default sheet
