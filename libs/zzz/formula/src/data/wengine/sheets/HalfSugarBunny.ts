import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/HalfSugarBunny'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  registerBuff,
  teamBuff,
} from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'HalfSugarBunny'
const { phase } = own.wengine

const { activateExtendEtherVeil } = allBoolConditionals(key)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Conditional buffs
  registerBuff(
    'passive_enerRegen',
    ownBuff.combat.enerRegen.add(
      cmpSpecialtyAndEquipped(key, percent(subscript(phase, dm.enerRegen)))
    ),
    showSpecialtyAndEquipped(key)
  ),
  registerBuff(
    'passive_atk_',
    teamBuff.combat.atk_.addOnce(
      key,
      cmpSpecialtyAndEquipped(key, percent(subscript(phase, dm.atk_)))
    ),
    showSpecialtyAndEquipped(key)
  ),
  registerBuff(
    'passive_hp_',
    teamBuff.combat.hp_.addOnce(
      key,
      cmpSpecialtyAndEquipped(key, percent(subscript(phase, dm.hp_)))
    ),
    showSpecialtyAndEquipped(key)
  ),
  // Unconfirmed whether two wearers stack this (#684). "Only one instance" comes
  // before it in the text, and only ATK and Max HP are `GlobalUnique` in the game
  // data. But its `Refresh` stacking is also what Dreamlit Hearth's squad buff has,
  // which doesn't stack (ZenlessData 3.4):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Weapon_Ability_14134.json#L33-L41
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Weapon_Ability_14134_1.json#L38-L45
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Weapon_Ability_14145_1.json#L31-L40
  registerBuff(
    'cond_crit_dmg_',
    teamBuff.combat.crit_dmg_.add(
      cmpSpecialtyAndEquipped(
        key,
        activateExtendEtherVeil.ifOn(percent(subscript(phase, dm.crit_dmg_)))
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
