import {
  cmpEq,
  cmpGE,
  prod,
  subscript,
  sum,
  tagVal,
} from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/JoyauDore'
import { remielleFluxAttribute } from '../../char/remielleFlux'
import {
  allNumConditionals,
  namedEntries,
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
const { phase } = own.wengine

const { windExSpecialUsed } = allNumConditionals(key, true, 0, dm.stacks)

// Save the missed share so an absent (zero) setting gives full coverage.
// Read it on the recipient after selecting the single active squad buff.
// https://github.com/hiranaka99/zzz-optimizer/issues/272#issuecomment-7891334213
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/noun.json#L92-L97
const { buildupMissed } = allNumConditionals(key, false, 0, 1)
const coverage = cmpEq(
  tagVal('buildup'),
  'anomaly',
  sum(1, prod(-1, buildupMissed.withTag({ et: 'target', src: null }))),
  1
)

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
  // Listed once, and applied to Vortex and to the Wind Attribute Anomaly
  registerBuff(
    'cond_vortex_windswept_buff_',
    ownBuff.combat.buff_.add(damageBonus),
    showSpecialtyAndEquipped(key),
    undefined,
    false
  ),
  namedEntries(
    'cond_vortex_windswept_buff_',
    ownBuff.combat.buff_.addWithDmgType('vortex', damageBonus),
    ownBuff.combat.buff_.wind.addWithDmgType('anomaly', damageBonus)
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
      ),
      coverage
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
