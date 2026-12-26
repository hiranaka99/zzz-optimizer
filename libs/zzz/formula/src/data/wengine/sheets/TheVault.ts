import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/TheVault'
import { allBoolConditionals, own, ownBuff, teamBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'TheVault'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { ether_hit } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'cond_dmg_',
    teamBuff.combat.common_dmg_.addOnce(
      key,
      gate(ether_hit.ifOn(subscript(phase, dm.dmg_)))
    )
  ),
  // The equipper's own, unlike the DMG. ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/13103.json#L98
  buff(
    'cond_enerRegen',
    ownBuff.combat.enerRegen.add(
      gate(ether_hit.ifOn(subscript(phase, dm.enerRegen)))
    )
  )
)
export default sheet
