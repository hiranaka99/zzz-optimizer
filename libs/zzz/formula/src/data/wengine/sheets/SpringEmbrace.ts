import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/SpringEmbrace'
import { allBoolConditionals, own, ownBuff, teamBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'SpringEmbrace'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { when_attacked } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_dmg_red_',
    ownBuff.combat.dmg_red_.add(gate(subscript(phase, dm.dmg_red_)))
  ),

  // Energy Generation Rate, not Energy Regen. ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/13011.json#L98
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/WeaponAbility/Weapon_Ability_13011.json#L66
  buff(
    'cond_enerGenRate_',
    teamBuff.combat.enerGenRate_.addOnce(
      key,
      gate(when_attacked.ifOn(subscript(phase, dm.enerGenRate_)))
    )
  )
)
export default sheet
