import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/DemaraBatteryMarkII'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'DemaraBatteryMarkII'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { dodgeCounterOrAssistHit } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_electric_dmg_',
    ownBuff.combat.dmg_.electric.add(
      gate(subscript(phase, dm.passive_electric_dmg_))
    )
  ),

  // Energy Generation Rate, not Energy Regen. ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/13101.json#L98
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/WeaponAbility/Weapon_Ability_13101.json#L64
  buff(
    'enerGenRate_',
    ownBuff.combat.enerGenRate_.add(
      gate(dodgeCounterOrAssistHit.ifOn(subscript(phase, dm.enerGenRate_)))
    )
  )
)
export default sheet
