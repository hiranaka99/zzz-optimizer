import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/UnfetteredGameBall'
import { allBoolConditionals, own, registerBuff, teamBuff } from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'UnfetteredGameBall'
const { phase } = own.wengine

const { anomaly_counter } = allBoolConditionals(key)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Conditional buffs
  // "All units' CRIT Rate against the struck enemy increases". The game puts it on
  // the enemy, which is the same as a squad buff against one enemy. ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/14002.json#L98
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/WeaponAbility/Weapon_Ability_14002.json#L128-L141
  registerBuff(
    'cond_crit_',
    teamBuff.combat.crit_.addOnce(
      key,
      cmpSpecialtyAndEquipped(
        key,
        anomaly_counter.ifOn(subscript(phase, dm.crit_))
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
