import {
  cmpGE,
  max,
  min,
  type NumNode,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Cissia'
import {
  allBoolConditionals,
  allNumConditionals,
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
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Cissia'
const { char } = own

/**
 * Numbers that no generated stat carries: they exist only in the skill
 * description text (`char_Cissia_gen.json`). The source is quoted verbatim
 * above each entry: search for it after a data bump and re-check the number.
 * Every other number on this sheet is read from the data map.
 */
const textValues = {
  // Ultimate: Ophidiophobia. Description text: "After using this skill,
  // activate <ct color=#FFFFFF>Ether Veil: Cold-Blooded</ct>, lasting 30s.
  // All squad members' CRIT DMG increases by 5% for the duration."
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1521.json#L1013
  etherVeil_crit_dmg_: 0.05,
  // Corrode Bone. Description text: "Each trigger increases CRIT Rate by 6% for
  // 15s, stacking up to 3 times."
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1521.json#L271
  corrodeBone_crit_: 0.06,
  corrodeBone_maxStacks: 3,
} as const

/**
 * `venom`: Venom is held or ran out less than 30s ago. The Core Passive's DEF ignore,
 * Mindscape 1's squad RES ignore and the Additional Ability's CRIT DMG share
 * this timing: the game puts them in the same squad modifier.
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Cissia_UniqueSkill.json#L1047-L1094
 *
 * `etherVeil`: the Ultimate's Ether Veil: Cold-Blooded is active.
 */
const { venom, etherVeil } = allBoolConditionals(key)
const { corrodeBone } = allNumConditionals(
  key,
  true,
  0,
  textValues.corrodeBone_maxStacks
)

// Core Passive: Fatal Concoction. It reads out-of-combat Energy Regen
// (`property(SPRecover)`, not `SPRecover_Battle`) and converts it continuously,
// with no rounding to whole steps. The cap covers the base value too, and
// Mindscape 1's multiplier (`AS_DefenceRatio_ExtraRatio`) applies after it.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Cissia_UniqueSkill.json#L572-L580
const core_defIgn_ = prod(
  min(
    percent(subscript(char.core, dm.core.max_defIgn_)),
    sum(
      percent(subscript(char.core, dm.core.defIgn_)),
      prod(
        max(0, sum(own.initial.enerRegen, -dm.core.enerRegen_threshold)),
        1 / dm.core.enerRegen_step,
        percent(subscript(char.core, dm.core.defIgn_per_step))
      )
    )
  ),
  cmpGE(char.mindscape, 1, dm.m1.defIgn_mult, 1)
)

/**
 * Additional Ability: another Agent is a Stun Agent or shares Cissia's
 * Attribute. Cissia is always one of the Electric Agents counted.
 */
const ability_check = (node: NumNode) =>
  cmpGE(
    sum(team.common.count.withSpecialty('stun'), team.common.count.electric),
    2,
    node
  )

// Core Passive: Fatal Concoction. The extra ATK is added to the Base DMG of
// Corrode Bone's own hits (`Actor_AddedAttackDelta`), and scales with
// in-combat ATK.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Cissia_UniqueSkill.json#L626-L641
const core_corrodeBone_addlMult_ = ownBuff.combat.addlMult_.add(
  percent(subscript(char.core, dm.core.corrodeBone_atk))
)
// "1/2 Electric characters": the game counts every Electric Agent in the squad,
// Cissia included, and uses the higher value from two up.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Cissia_UniqueSkill.json#L642-L687
const electricAgents = team.common.count.electric
const core_corrodeBone_dazeInc_ = ownBuff.combat.dazeInc_.add(
  cmpGE(
    electricAgents,
    dm.core.daze_count2,
    percent(dm.core.dazeInc2_),
    cmpGE(electricAgents, dm.core.daze_count1, percent(dm.core.dazeInc1_))
  )
)
// Mindscape 1. `OnHitOther`, limited to Corrode Bone's own hits. It belongs to
// one direct hit, so it stays on the shared stat (#381).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Cissia_Talent_01.json#L80-L101
const m1_corrodeBone_electric_resIgn_ = ownBuff.combat.resIgn_.electric.add(
  cmpGE(char.mindscape, 1, percent(dm.m1.corrodeBone_electric_resIgn_))
)
// Mindscape 2
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Cissia_Talent_02.json#L83-L104
const m2_serpentsKiss_dmg_ = ownBuff.combat.common_dmg_.add(
  cmpGE(char.mindscape, 2, percent(dm.m2.serpentsKiss_dmg_))
)

// Mindscapes 4 and 6 trigger extra Corrode Bones that deal no Daze:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Cissia_UniqueSkill.json#L688-L701
// They get the same extra ATK and M1 RES ignore as the ordinary ones (both
// linked above, `Cissia_Curse_AttackProperty_03`), and the same CRIT Rate
// stacks:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Cissia_CurseBurst_CritUp.json#L15-L42
// The skill has a single DMG Multiplier, so they deal the listed Corrode
// Bone's damage and get no hit of their own. Trigger counts are not modelled.

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackSerpentsKiss',
      0,
      { ...getBaseTag(data_gen), damageType1: 'basic' },
      'atk',
      undefined,
      m2_serpentsKiss_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'CorrodeBone',
      0,
      { ...getBaseTag(data_gen), damageType1: 'basic' },
      'atk',
      undefined,
      core_corrodeBone_addlMult_,
      core_corrodeBone_dazeInc_,
      m1_corrodeBone_electric_resIgn_
    )
  ),

  // Core Passive
  // `OnHitOther` covers direct hits only, and its predicate Electric ones only.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Cissia_UniqueSkill.json#L1060-L1076
  registerBuff(
    'core_electric_defIgn_',
    teamBuff.combat.direct_defIgn_.electric.add(venom.ifOn(core_defIgn_))
  ),
  // The hit overrides above apply these bonuses. Only list them here.
  listHitBonus('core_corrodeBone_addlMult_', core_corrodeBone_addlMult_),
  listHitBonus('core_corrodeBone_dazeInc_', core_corrodeBone_dazeInc_),

  // Corrode Bone
  registerBuff(
    'corrodeBone_crit_',
    ownBuff.combat.crit_.add(
      prod(
        min(corrodeBone, textValues.corrodeBone_maxStacks),
        percent(textValues.corrodeBone_crit_)
      )
    )
  ),

  // Mindscapes 1 and 2
  // The same `OnHitOther` hook as the DEF ignore.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Cissia_UniqueSkill.json#L1077-L1082
  registerBuff(
    'm1_electric_resIgn_',
    teamBuff.combat.direct_resIgn_.electric.add(
      cmpGE(char.mindscape, 1, venom.ifOn(percent(dm.m1.electric_resIgn_)))
    )
  ),
  listHitBonus(
    'm1_corrodeBone_electric_resIgn_',
    m1_corrodeBone_electric_resIgn_,
    1
  ),
  listHitBonus('m2_serpentsKiss_dmg_', m2_serpentsKiss_dmg_, 2),

  // Ultimate
  registerBuff(
    'etherVeil_crit_dmg_',
    teamBuff.combat.crit_dmg_.add(
      etherVeil.ifOn(percent(textValues.etherVeil_crit_dmg_))
    )
  ),

  // Additional Ability
  registerBuff(
    'ability_crit_dmg_',
    teamBuff.combat.crit_dmg_.add(
      ability_check(venom.ifOn(percent(dm.ability.crit_dmg_)))
    )
  ),
  registerBuff(
    'ability_self_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      ability_check(venom.ifOn(percent(dm.ability.self_crit_dmg_)))
    )
  )
)
export default sheet
