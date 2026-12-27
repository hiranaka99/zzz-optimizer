import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/HalfSugarBunny'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  teamBuff,
} from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'HalfSugarBunny'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { activateExtendEtherVeil } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff(
    'passive_enerRegen',
    ownBuff.combat.enerRegen.add(gate(percent(subscript(phase, dm.enerRegen))))
  ),
  buff(
    'passive_atk_',
    teamBuff.combat.atk_.addOnce(key, gate(percent(subscript(phase, dm.atk_))))
  ),
  buff(
    'passive_hp_',
    teamBuff.combat.hp_.addOnce(key, gate(percent(subscript(phase, dm.hp_))))
  ),
  // Whether two wearers' CRIT DMG bonuses stack is unconfirmed (#908).
  // "Only one instance" precedes the CRIT DMG clause, and only ATK and Max HP
  // are `GlobalUnique` in the game data. The CRIT DMG buff uses `Refresh`, as
  // does Dreamlit Hearth's non-stacking squad buff (ZenlessData 3.4):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Weapon_Ability_14134.json#L33-L41
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Weapon_Ability_14134_1.json#L38-L45
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Weapon_Ability_14145_1.json#L31-L40
  buff(
    'cond_crit_dmg_',
    teamBuff.combat.crit_dmg_.add(
      gate(
        activateExtendEtherVeil.ifOn(percent(subscript(phase, dm.crit_dmg_)))
      )
    )
  )
)
export default sheet
