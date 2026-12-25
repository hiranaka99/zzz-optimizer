import {
  cmpEq,
  cmpGE,
  max,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Velina'
import { vortexSelection, windbiteMult_ } from '../../common/vortexAttribution'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  registerBuffFormula,
} from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'
import { velinaAbloom } from '../velinaAbloom'
import { condensedHits, convertedHit, sweepingBuffs } from '../velinaCyclone'
import { cycloneReductions } from '../velinaCycloneRes'
import { velinaM4 } from '../velinaM4'
import { velinaM6 } from '../velinaM6'
import { teaPartyAnomalyBonus, windsweptBuffs } from '../velinaTeaParty'

const key: CharacterKey = 'Velina'

// Below two Windbite, a Vortex grants 1 point and summons Condensed Cyclone.
// That pair can trigger once every 3s at every Core level, ignoring time
// scale. Vortex itself has no cooldown. At two points the next Vortex spends
// both and summons Sweeping Cyclone without the gain. M2's Windswept gain has
// its own 5s timer. No rotation estimate uses these timings yet.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1561.json#L1683-L1684
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1561.json#L1708-L1710
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/FileCfg/AbilityConfigTemplateTb.json#L17597-L17728
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Velina_UniqueSkill.json#L507-L520
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Velina_UniqueSkill.json#L763-L861
// https://github.com/hiranaka99/zzz-optimizer/issues/281#issuecomment-7868501461
const { spendWindbite } = allBoolConditionals(key)

// Breeze in Bloom uses fractional steps of initial Energy Regen.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_UniqueSkill.json#L350-L405
const steps = prod(
  max(0, sum(own.initial.enerRegen, -dm.core.initEnerRegen)),
  1 / dm.core.enerRegenStep
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm, convertedHit),
  condensedHits,
  velinaAbloom,
  sweepingBuffs,
  velinaM4,
  velinaM6,

  // Buffs
  // Only the two-Windbite branch modifies this Vortex's DMG Multiplier.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_UniqueSkill.json#L763-L840
  // 3.4: Velina need not land the trigger. With her off field, Miyabi's Frost
  // Vortex on her Wind spent both points and gained the full addition. No
  // other attribute or reverse-order spend was measured.
  // https://github.com/hiranaka99/zzz-optimizer/issues/273#issuecomment-7890698770
  registerBuff(
    'core_windbiteMult_',
    windbiteMult_.add(
      cmpEq(
        vortexSelection.vortexOwner,
        Number(data_gen.id),
        // Every member reads it, also while she has no Core Skill level because
        // she isn't in the roster.
        cmpEq(
          own.char.key,
          key,
          spendWindbite.ifOn(
            percent(subscript(own.char.core, dm.core.windbiteMult_))
          )
        )
      )
    )
  ),
  registerBuffFormula(
    'core_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      min(
        percent(dm.core.max_common_dmg_),
        prod(steps, percent(dm.core.common_dmg_))
      )
    )
  ),
  registerBuffFormula(
    'core_anomMas',
    ownBuff.combat.anomMas.add(
      min(dm.core.max_anomMas, prod(steps, dm.core.anomMas))
    )
  ),
  windsweptBuffs,
  // Catalysis and Wind both use Actor_BuffDamageRatio.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_MathSkill.json#L95-L115
  registerBuff(
    'ability_vortex_buff_',
    ownBuff.combat.buff_.addWithDmgType('vortex', teaPartyAnomalyBonus)
  ),
  // Catalysis modifies Actor_AllDamageResist without a squad check.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_Talent_01.json#L26-L41
  registerBuff(
    'm1_vortex_resIgn_',
    ownBuff.combat.resIgn_.addWithDmgType(
      'vortex',
      cmpGE(own.char.mindscape, 1, percent(dm.m1.vortex_resIgn_))
    )
  ),
  cycloneReductions
)
export default sheet
