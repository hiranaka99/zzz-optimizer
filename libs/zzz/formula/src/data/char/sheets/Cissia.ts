import { cmpGE, min, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Cissia'
import {
  allBoolConditionals,
  allListConditionals,
  allNumConditionals,
  enemyDebuff,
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
 * Numbers that exist only in the skill description text
 * (`char_Cissia_gen.json`), quoted verbatim above each entry: search for them
 * after a data bump and re-check the numbers. Every other number on this sheet
 * is read from the data map.
 */
const textValues = {
  // Corrode Bone: "Each trigger increases CRIT Rate by 6% for 15s, stacking up
  // to 3 times."
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1521.json#L271
  corrodeBone_crit_: 0.06,
  corrodeBone_maxStacks: 3,
} as const

// TODO: Add conditionals
const { boolConditional } = allBoolConditionals(key)
const { listConditional } = allListConditionals(key, ['val1', 'val2'])
const { numConditional } = allNumConditionals(key, true, 0, 2)
const { corrodeBone } = allNumConditionals(
  key,
  true,
  0,
  textValues.corrodeBone_maxStacks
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
  // The hit overrides apply these bonuses. Only list them here.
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
  listHitBonus(
    'm1_corrodeBone_electric_resIgn_',
    m1_corrodeBone_electric_resIgn_,
    1
  ),
  listHitBonus('m2_serpentsKiss_dmg_', m2_serpentsKiss_dmg_, 2),

  // Buffs
  registerBuff(
    'm6_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 6, boolConditional.ifOn(1))
    )
  ),
  registerBuff(
    'team_dmg_',
    teamBuff.combat.common_dmg_.add(listConditional.map({ val1: 1, val2: 2 }))
  ),
  registerBuff('enemy_defRed_', enemyDebuff.common.defRed_.add(numConditional))
)
export default sheet
