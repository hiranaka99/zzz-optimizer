import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/RiotSuppressorMarkVI'
import {
  allBoolConditionals,
  namedEntries,
  own,
  ownBuff,
  registerBuff,
} from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'RiotSuppressorMarkVI'
const { phase } = own.wengine

const { charge } = allBoolConditionals(key)

const basic_dash_ether_dmg_ = cmpSpecialtyAndEquipped(
  key,
  charge.ifOn(subscript(phase, dm.basic_dash_ether_dmg_))
)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Passive buffs
  registerBuff(
    'passive_crit_',
    ownBuff.combat.crit_.add(
      cmpSpecialtyAndEquipped(key, subscript(phase, dm.passive_crit_))
    ),
    showSpecialtyAndEquipped(key)
  ),

  // Conditional buffs
  // Ether Basic Attacks and Dash Attacks, ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/14124.json#L98
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/WeaponAbility/Weapon_Ability_14124.json#L23-L71
  // Listed once, and applied per damage type
  registerBuff(
    'basic_dash_ether_dmg_',
    ownBuff.combat.dmg_.ether.add(basic_dash_ether_dmg_),
    showSpecialtyAndEquipped(key),
    undefined,
    false
  ),
  namedEntries(
    'basic_dash_ether_dmg_',
    ...(['basic', 'dash'] as const).map((type) =>
      ownBuff.combat.dmg_.ether.addWithDmgType(type, basic_dash_ether_dmg_)
    )
  )
)
export default sheet
