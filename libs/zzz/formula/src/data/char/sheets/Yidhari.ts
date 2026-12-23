import {
  cmpGE,
  constant,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Yidhari'
import {
  allBoolConditionals,
  allNumConditionals,
  customHeal,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  team,
  teamBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  listHitBonus,
  mindscapeGate,
  registerAllDmgDazeAndAnom,
} from '../util'
import { wellspringHp_, wellspringOn } from '../wellspring'

const key = 'Yidhari' satisfies CharacterKey
const baseTag = getBaseTag(data_gen)

const { char } = own

const { etherVeil, erudition } = allBoolConditionals(key)
// Charging Basic Attack: Frostbite Embrace leaves at least 25% of Max HP:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1051.json#L266
const { missingHp } = allNumConditionals(key, true, 0, 75)

// The bonus stops growing at this much missing HP:
// `AS_MaxBuffAddedDamageRatio * min(1 - CurHP / MaxHP, 1 - AS_MaxBuffHPRatio) / (1 - AS_MaxBuffHPRatio)`
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yidhari_UniqueSkill.json#L194
// The dump's 0.3 for `AS_MaxBuffHPRatio` is a placeholder. The game uses 50%:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1051.json#L1908
const coreMaxMissingHp = 100 * (1 - dm.core.hpThreshold1)

// The charge built during Basic Attack: Frostbite Embrace, in % of the 86 frames
// of the 3rd charge level. The 2nd level starts at 46 frames, so from 54%.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yidhari_ChargeAttack.json#L870-L987
const { crushingStrikeCharge } = allNumConditionals(key, true, 0, 100)

// The game adds `CurChargeFrame / 86 * AS_MaxATK03AddedDamageRatio` to the DMG
// Bonus of the 3rd hit only. The dump's 0.5 for the maximum is a placeholder.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yidhari_ChargeAttack.json#L473-L504
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1051.json#L266
const crushingStrike_common_dmg_ = ownBuff.combat.common_dmg_.add(
  prod(crushingStrikeCharge, constant(1 / 100), percent(0.3))
)

const missingHpAmount = prod(own.final.hp, missingHp, constant(1 / 100))
// Frost Coil and Glacial Crush heal `(MaxHP - CurHP) * AS_ExspRecoverHPRatio`,
// which is 33% for both:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yidhari_Space.json#L952-L989
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1051.json#L934
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1051.json#L944
const exSpecial_heal = prod(missingHpAmount, percent(0.33))

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // The rows are 1st-Hit, 1st-Hit (ALT), 2nd-Hit and 3rd-Hit
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackCrushingStrike',
      3,
      { ...baseTag, damageType1: 'basic' },
      'sheerForce',
      undefined,
      crushingStrike_common_dmg_
    )
  ),

  // The text only says "10% HP". The game heals by a `Percentage`, which is of
  // Max HP: Starlight - Billy's heals `threshold - CurHP / MaxHP` up to a threshold.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yidhari_Space.json#L585-L607
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/SPBilly_Talent_03.json#L140-L151
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1051.json#L261
  customHeal('crushingStrike_heal', prod(own.final.hp, percent(0.1))),
  customHeal('frostCoil_heal', exSpecial_heal),
  customHeal('glacialCrush_heal', exSpecial_heal),
  // Only the Glacial Crush chained from another EX Special Attack heals more:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1051.json#L1931
  customHeal(
    'm1_glacialCrush_heal',
    ...mindscapeGate(
      1,
      prod(exSpecial_heal, percent(1 + dm.m1.healingIncrease))
    )
  ),
  customHeal(
    'm6_heal',
    ...mindscapeGate(6, prod(own.final.hp, percent(dm.m6.healing)))
  ),

  // Buffs
  registerBuff(
    'etherVeil_hp_',
    teamBuff.combat.hp_.add(wellspringHp_(key, etherVeil, 0.05))
  ),
  listHitBonus('crushingStrike_common_dmg_', crushingStrike_common_dmg_),
  registerBuff(
    'core_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      prod(
        min(missingHp, coreMaxMissingHp),
        subscript(char.core, dm.core.common_dmg_),
        constant(1 / coreMaxMissingHp)
      )
    )
  ),
  // Active at `CurHP / MaxHP <= 50%`:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yidhari_MathSkill.json#L86-L123
  registerBuff(
    'ability_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      cmpGE(
        sum(
          team.common.count.withSpecialty('stun'),
          team.common.count.withSpecialty('support')
        ),
        1,
        cmpGE(
          missingHp,
          100 * (1 - dm.ability.hpThreshold),
          percent(dm.ability.crit_dmg_)
        )
      )
    )
  ),
  registerBuff(
    'm1_basic_ice_resIgn_',
    ownBuff.combat.resIgn_.ice.addWithDmgType(
      'basic',
      cmpGE(char.mindscape, 1, percent(dm.m1.ice_resIgn_))
    )
  ),
  registerBuff(
    'm1_exSpecial_ice_resIgn_',
    ownBuff.combat.resIgn_.ice.addWithDmgType(
      'exSpecial',
      cmpGE(char.mindscape, 1, percent(dm.m1.ice_resIgn_))
    )
  ),
  registerBuff(
    'm2_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      cmpGE(char.mindscape, 2, percent(dm.m2.crit_dmg_))
    )
  ),
  // M4 checks for the zone `ThemeSpace_Type_01`, whoever activated it:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Yidhari_Talent_03.json#L10
  registerBuff(
    'm4_hp_',
    ownBuff.combat.hp_.add(
      cmpGE(char.mindscape, 4, cmpGE(wellspringOn(key), 1, percent(dm.m4.hp_)))
    )
  ),
  registerBuff(
    'm6_sheer_dmg_',
    ownBuff.combat.sheer_dmg_.add(
      cmpGE(char.mindscape, 6, erudition.ifOn(percent(dm.m6.sheer_dmg_)))
    )
  )
)
export default sheet
