import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/RiotSuppressorMarkVI'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'RiotSuppressorMarkVI'
const { phase } = own.wengine
const { buff, dmgTypeBuff, gate } = wengineBuffs(key)

const { charge } = allBoolConditionals(key)

const basic_dash_ether_dmg_ = gate(
  charge.ifOn(subscript(phase, dm.basic_dash_ether_dmg_))
)

const sheet = registerWengine(
  key,

  buff(
    'passive_crit_',
    ownBuff.combat.crit_.add(gate(subscript(phase, dm.passive_crit_)))
  ),

  // Ether Basic Attacks and Dash Attacks, ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/14124.json#L98
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/WeaponAbility/Weapon_Ability_14124.json#L23-L71
  dmgTypeBuff(
    'basic_dash_ether_dmg_',
    ownBuff.combat.dmg_.ether,
    ['basic', 'dash'],
    basic_dash_ether_dmg_
  )
)
export default sheet
