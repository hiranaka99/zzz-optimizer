import type { NumNode } from '@genshin-optimizer/pando/engine'
import { cmpGE, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Ellen'
import {
  allBoolConditionals,
  allNumConditionals,
  namedEntries,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  team,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Ellen'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { ice_attacks } = allNumConditionals(key, true, 0, dm.ability.stacks)
const { exSpecial_chain_quickCharge, feast_begins } = allBoolConditionals(key)
const { flash_freeze_consumed } = allNumConditionals(key, true, 0, dm.m1.stacks)
const { flash_freeze } = allNumConditionals(key, true, 0, 3)

// Potential Lv. 1 replaces the Core Passive and the Additional Ability:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1191.json#L2210-L2211
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1191.json#L2308-L2309
const enhancedKit = (value: NumNode) => cmpGE(char.potential, 1, value)

const ability_check = (a: number | NumNode) =>
  cmpGE(
    sum(
      enhancedKit(team.common.count.withSpecialty('stun')),
      team.common.count.ice,
      team.common.count.withFaction('VictoriaHousekeepingCo')
    ),
    3,
    a
  )

const core_crit_dmg_ = percent(subscript(char.core, dm.core.crit_dmg_))
const core_basic_crit_dmg_ = ownBuff.combat.crit_dmg_.addWithDmgType(
  'basic',
  core_crit_dmg_
)
const core_dash_crit_dmg_ = ownBuff.combat.crit_dmg_.addWithDmgType(
  'dash',
  core_crit_dmg_
)
// The game only adds the Core Passive to Chain Attacks, Ultimates, Icy Blade
// (`Card_A_01` and `Ellen_Upgrade_AttackProperty`) and Glacial Blade Wave
// (`Enhance_02_03` to `_05`) with the zone tag of the enhanced kit's ability,
// `Ellen_Upgrade_01`:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/EllenAbility/Ellen_UniqueSkill.json#L23-L77
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Ellen_Upgrade_01.json#L142-L149
const core_enhanced_crit_dmg_ = enhancedKit(core_crit_dmg_)
// Part of the Basic Attack CRIT DMG that the sheet lists as one buff
const core_enhancedBasic_crit_dmg_ = namedEntries(
  'core_basic_crit_dmg_',
  ownBuff.combat.crit_dmg_.addWithDmgType('basic', core_enhanced_crit_dmg_)
)
// The game adds this to the hit's `Actor_AddedDamageRatio`, the DMG Bonus:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1191.json#L2358
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/EllenAbility/Ellen_Talent_04.json#L171-L189
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L7015-L7019
const m6_dash_dmg_ = ownBuff.combat.dmg_.addWithDmgType(
  'dash',
  cmpGE(char.mindscape, 6, feast_begins.ifOn(percent(dm.m6.dmg_)))
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic attack saw teeth trimming is physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackSawTeethTrimming',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackSawTeethTrimming',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackSawTeethTrimming',
      2,
      { damageType1: 'basic' },
      'atk'
    ),
    // Dash attack monstrous wave is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackMonstrousWave',
      0,
      { damageType1: 'dash' },
      'atk'
    ),
    // Per-hit buffs
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackArcticAmbush',
      2,
      { ...baseTag, damageType1: 'dash' },
      'atk',
      undefined,
      ...core_dash_crit_dmg_,
      ...m6_dash_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFlashFreezeTrimming',
      0,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      ...core_basic_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFlashFreezeTrimming',
      1,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      ...core_basic_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFlashFreezeTrimming',
      2,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      ...core_basic_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackGlacialBladeWave',
      0,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      ...core_enhancedBasic_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackGlacialBladeWave',
      1,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      ...core_enhancedBasic_crit_dmg_
    ),
    ...[0, 1, 2].map((hit) =>
      dmgDazeAndAnomOverride(
        dm,
        'basic',
        'BasicAttackIcyBlade',
        hit,
        { ...baseTag, damageType1: 'basic' },
        'atk',
        undefined,
        ...core_enhancedBasic_crit_dmg_
      )
    )
  ),

  // Buffs
  registerBuff(
    'core_basic_crit_dmg_',
    core_basic_crit_dmg_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'core_dash_crit_dmg_',
    core_dash_crit_dmg_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'core_chain_crit_dmg_',
    ownBuff.combat.crit_dmg_.addWithDmgType('chain', core_enhanced_crit_dmg_)
  ),
  registerBuff(
    'core_ult_crit_dmg_',
    ownBuff.combat.crit_dmg_.addWithDmgType('ult', core_enhanced_crit_dmg_)
  ),
  registerBuff(
    'ability_ice_dmg_',
    ownBuff.combat.dmg_.ice.add(
      ability_check(prod(ice_attacks, percent(dm.ability.ice_dmg_)))
    )
  ),
  registerBuff(
    'ability_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      ability_check(
        prod(
          ice_attacks,
          percent(subscript(char.potential, dm.potential.crit_dmg_))
        )
      )
    )
  ),
  // The game ignores Ice RES in `OnHitOther`, which only covers direct hits
  // (#378):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Ellen_MathSkill_Upgrade_01.json#L16-L50
  registerBuff(
    'ability_ice_resIgn_',
    ownBuff.combat.direct_resIgn_.ice.add(
      ability_check(
        cmpGE(
          ice_attacks,
          dm.potential.stackThreshold,
          percent(subscript(char.potential, dm.potential.ice_resIgn_))
        )
      )
    )
  ),
  registerBuff(
    'm1_crit_',
    ownBuff.combat.crit_.add(
      cmpGE(
        char.mindscape,
        1,
        prod(flash_freeze_consumed, percent(dm.m1.crit_))
      )
    )
  ),
  registerBuff(
    'm2_exSpecial_crit_dmg_',
    ownBuff.combat.crit_dmg_.addWithDmgType(
      'exSpecial',
      cmpGE(char.mindscape, 2, prod(flash_freeze, percent(dm.m2.crit_dmg_)))
    )
  ),
  registerBuff(
    'm6_pen_',
    ownBuff.combat.pen_.add(
      cmpGE(
        char.mindscape,
        6,
        exSpecial_chain_quickCharge.ifOn(percent(dm.m6.pen_))
      )
    )
  ),
  registerBuff('m6_dash_dmg_', m6_dash_dmg_, undefined, undefined, false)
)
export default sheet
