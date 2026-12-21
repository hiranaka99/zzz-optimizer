import { stackToken } from '@genshin-optimizer/game-opt/engine'
import {
  cmpEq,
  cmpNE,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/CrimsonMoonCasket'
import {
  allBoolConditionals,
  notOwnBuff,
  own,
  ownBuff,
  percent,
  registerBuff,
  type Tag,
} from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'CrimsonMoonCasket'
const { phase } = own.wengine

const { windExSpecialUsed } = allBoolConditionals(key)

/*
 * Squad DMG: "DMG dealt by all other squad members increases by 20% … Only one
 * instance of the DMG increase effect can exist in the same squad."
 * (HakushinData `weapon/14162.json`, 3.4.) The check modifier goes to
 * `TeamAvatars` and adds the buff only `ByNot ByIsModifierCaster`, with
 * `Replace` stacking:
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Weapon_Ability_14162_1.json#L28-L104
 *
 * So each member gets at most one instance, never from their own copy. Model it
 * with two once-per-squad winners: the first triggered wearer buffs every other
 * member, and a second triggered wearer, if any, buffs the first.
 */
const squadDmg = cmpSpecialtyAndEquipped(
  key,
  windExSpecialUsed.ifOn(percent(subscript(phase, dm.dmg_)))
)
const firstWearer = stackToken<Tag>(key, squadDmg, 'squadDmgFirst')
const secondWearer = stackToken<Tag>(
  key,
  // Only wearers that did not win the first channel compete for the second
  cmpEq(firstWearer.out, 0, squadDmg),
  'squadDmgSecond'
)
const targetIsFirstWearer = cmpNE(firstWearer.out.with('et', 'target'), 0, 1)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Passive buffs
  registerBuff(
    'passive_crit_',
    ownBuff.combat.crit_.add(
      cmpSpecialtyAndEquipped(key, percent(subscript(phase, dm.crit_)))
    ),
    showSpecialtyAndEquipped(key)
  ),
  // The game ignores Wind RES in `OnHitOther`, which only covers direct hits.
  // A Windswept capture agrees (#272 Run B):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Weapon_Ability_14162.json#L18-L26
  // https://github.com/hiranaka99/zzz-optimizer/issues/272#issuecomment-7891334213
  registerBuff(
    'passive_wind_resIgn_',
    ownBuff.combat.direct_resIgn_.wind.add(
      cmpSpecialtyAndEquipped(key, percent(subscript(phase, dm.wind_resIgn_)))
    ),
    showSpecialtyAndEquipped(key)
  ),

  // Conditional buffs
  registerBuff(
    'cond_dazeInc_',
    ownBuff.combat.dazeInc_.add(
      cmpSpecialtyAndEquipped(
        key,
        windExSpecialUsed.ifOn(percent(subscript(phase, dm.dazeInc_)))
      )
    ),
    showSpecialtyAndEquipped(key)
  ),
  firstWearer.entries,
  secondWearer.entries,
  registerBuff(
    'cond_common_dmg_',
    notOwnBuff.combat.common_dmg_.add(
      sum(firstWearer.out, prod(secondWearer.out, targetIsFirstWearer))
    ),
    showSpecialtyAndEquipped(key),
    true
  )
)
export default sheet
