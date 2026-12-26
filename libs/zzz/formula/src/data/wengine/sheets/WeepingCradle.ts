import { prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/WeepingCradle'
import {
  allBoolConditionals,
  allNumConditionals,
  own,
  ownBuff,
  teamBuff,
} from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'WeepingCradle'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { offField, attack } = allBoolConditionals(key)
const { stacks } = allNumConditionals(key, true, 0, 6)

const sheet = registerWengine(
  key,

  // The equipper's own, only while off-field. ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/14121.json#L98
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/WeaponAbility/Weapon_Ability_14121.json#L390
  buff(
    'cond_enerRegen',
    ownBuff.combat.enerRegen.add(
      gate(offField.ifOn(subscript(phase, dm.enerRegen)))
    )
  ),
  // "Increase all units' DMG against a struck target". The game puts it on the
  // enemy, which is the same as a squad buff against one enemy. ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/14121.json#L98
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/WeaponAbility/Weapon_Ability_14121.json#L124-L130
  buff(
    'cond_dmg_',
    teamBuff.combat.common_dmg_.addOnce(
      key,
      gate(
        attack.ifOn(
          sum(
            subscript(phase, dm.dmg_),
            prod(stacks, subscript(phase, dm.inc_dmg_))
          )
        )
      )
    )
  )
)
export default sheet
