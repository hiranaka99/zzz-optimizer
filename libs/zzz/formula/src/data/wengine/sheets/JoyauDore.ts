import { cmpEq, cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { remielleFluxAttribute } from '../../char/remielleFlux'
import {
  allNumConditionals,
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

const key: WengineKey = 'JoyauDore'
const dm = mappedStats.wengine[key]
const { phase } = own.wengine

const { windExSpecialUsed } = allNumConditionals(key, true, 0, dm.stacks)

// Joyau Dore checks the EX hit's element. Remielle's Lumiflux EX follows
// Attribute Flux while her base attribute stays Lumiflux (ZZZ 3.4, #282).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Weapon_Ability_14156.json#L37-L59
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/TextMap/TextMap_ENTemplateTb.json#L369872-L369874
const stacks = cmpEq(
  own.char.key,
  'Remielle',
  cmpEq(remielleFluxAttribute, 'wind', windExSpecialUsed),
  cmpEq(own.char.attribute, 'wind', windExSpecialUsed)
)
const damageBonus = cmpSpecialtyAndEquipped(
  key,
  prod(stacks, percent(subscript(phase, dm.vortex_windswept_dmg_)))
)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Passive buffs
  registerBuff(
    'passive_anomProf',
    ownBuff.combat.anomProf.add(
      cmpSpecialtyAndEquipped(key, subscript(phase, dm.anomProf))
    ),
    showSpecialtyAndEquipped(key)
  ),
  // Conditional buffs
  registerBuff(
    'cond_vortex_buff_',
    ownBuff.combat.buff_.addWithDmgType('vortex', damageBonus),
    showSpecialtyAndEquipped(key)
  ),
  registerBuff(
    'cond_windswept_buff_',
    ownBuff.combat.buff_.wind.addWithDmgType('anomaly', damageBonus),
    showSpecialtyAndEquipped(key)
  ),
  registerBuff(
    'cond_anomProf',
    // "Only one instance of this effect can exist in the same squad"
    // (HakushinData weapon/14156.json). The team modifier goes to TeamAvatars
    // with `ModifierStacking: "Replace"`, ZenlessData 3.4:
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Weapon_Ability_14156_1.json#L14-L35
    teamBuff.combat.anomProf.addOnce(
      key,
      cmpSpecialtyAndEquipped(
        key,
        cmpGE(stacks, dm.stackThreshold, subscript(phase, dm.teamAnomProf))
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
