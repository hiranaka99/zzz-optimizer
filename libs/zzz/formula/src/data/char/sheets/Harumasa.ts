import { cmpGE, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Harumasa'
import { isStunned } from '../../common/enemy'
import {
  allBoolConditionals,
  allNumConditionals,
  customDmg,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  statScaledBaseDmg,
  team,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  enhancedAttackGate,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Harumasa'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { enemy_anomaly, electro_blitz, focus, haOtoNoYa } =
  allBoolConditionals(key)
const { gleaming_edge } = allNumConditionals(key, true, 0, dm.core.max_stacks)

const core_dash_crit_ = ownBuff.combat.crit_.addWithDmgType(
  'dash',
  percent(subscript(char.core, dm.core.crit_))
)
const core_dash_crit_dmg_ = ownBuff.combat.crit_dmg_.addWithDmgType(
  'dash',
  prod(gleaming_edge, percent(subscript(char.core, dm.core.crit_dmg_)))
)
const m2_dash_dmg_ = ownBuff.combat.dmg_.addWithDmgType(
  'dash',
  cmpGE(char.mindscape, 2, electro_blitz.ifOn(percent(dm.m2.dmg_)))
)
const potential_dash_electric_resIgn_ =
  ownBuff.combat.direct_resIgn_.electric.addWithDmgType(
    'dash',
    focus.ifOn(
      percent(subscript(char.potential, dm.potential.electric_resIgn_))
    )
  )
/**
 * The buffs of every hit tagged `FinishingSlash`: the three Slash hits and
 * Chasing Thunder. The tags come from combat log B of #78:
 * https://assets.analytics.moe/runs/run_1794663903486_z9c041p/combat-log.json
 * Mindscape 2's text names only Slash, but the game applies it by that tag:
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/HarumasaAbility/Harumasa_Talent_02.json#L42-L56
 */
const finishingSlashBuffs = [
  ...core_dash_crit_,
  ...core_dash_crit_dmg_,
  ...m2_dash_dmg_,
  ...potential_dash_electric_resIgn_,
]

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic attack cloud piercer hits 1-3 are physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackCloudPiercer',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackCloudPiercer',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackCloudPiercer',
      2,
      { damageType1: 'basic' },
      'atk'
    ),
    // Basic attack cloud piercer drift is physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackCloudPiercerDrift',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    // Dash attack hiten no tsuru is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackHitenNoTsuru',
      0,
      { damageType1: 'dash' },
      'atk'
    ),
    // Per-hit buffs
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackHitenNoTsuruSlash',
      0,
      { ...baseTag, damageType1: 'dash' },
      'atk',
      undefined,
      ...finishingSlashBuffs
    ),
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackHitenNoTsuruSlash',
      1,
      { ...baseTag, damageType1: 'dash' },
      'atk',
      undefined,
      ...finishingSlashBuffs
    ),
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackHitenNoTsuruSlash',
      2,
      { ...baseTag, damageType1: 'dash' },
      'atk',
      undefined,
      ...finishingSlashBuffs
    ),
    // Enhanced-only hits (HakushinData c89ce79, character/1201.json:1071, 1284
    // and 1317)
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'ChasingThunder',
      0,
      { ...baseTag, damageType1: 'dash' },
      'atk',
      ...enhancedAttackGate(),
      ...finishingSlashBuffs
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackNowhereToRunPatrol',
      0,
      { ...baseTag, damageType1: 'exSpecial' },
      'atk',
      ...enhancedAttackGate()
    ),
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'ZanshinScatteredBlossoms',
      0,
      { ...baseTag, damageType1: 'ult' },
      'atk',
      ...enhancedAttackGate()
    )
  ),

  ...customDmg(
    'm6_dmg',
    { ...baseTag, damageType1: 'elemental' },
    statScaledBaseDmg(own.final.atk, dm.m6.dmg),
    { cond: cmpGE(char.mindscape, 6, 'infer', '') },
    // Gate the final hit, since flat DMG is added after Base DMG
    ownBuff.formula.standardDmg.add(cmpGE(char.mindscape, 6, 1))
  ),

  // Buffs
  // The base kit's Core Passive covers only Slash. The Ultimate needs
  // `Harumasa_Upgrade_01`:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/HarumasaAbility/Harumasa_UniqueSkill.json#L39-L59
  registerBuff('core_dash_crit_', core_dash_crit_, undefined, undefined, false),
  registerBuff(
    'core_ult_crit_',
    ownBuff.combat.crit_.addWithDmgType(
      'ult',
      cmpGE(char.potential, 1, percent(subscript(char.core, dm.core.crit_)))
    )
  ),
  registerBuff(
    'core_dash_crit_dmg_',
    core_dash_crit_dmg_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'core_ult_crit_dmg_',
    ownBuff.combat.crit_dmg_.addWithDmgType(
      'ult',
      cmpGE(
        char.potential,
        1,
        prod(gleaming_edge, percent(subscript(char.core, dm.core.crit_dmg_)))
      )
    )
  ),
  registerBuff(
    'ability_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(
        sum(
          team.common.count.withSpecialty('stun'),
          team.common.count.withSpecialty('anomaly')
        ),
        1,
        cmpGE(
          sum(isStunned.ifOn(1), enemy_anomaly.ifOn(1)),
          1,
          percent(dm.ability.common_dmg_)
        )
      )
    )
  ),
  // One 12s modifier holds both Potential Awakening bonuses, and its RES ignore
  // is in `OnHitOther`, which only covers direct hits (#378). Both are 0 below
  // Potential Lv. 2:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Harumasa_Upgrade_02.json#L40-L95
  registerBuff(
    'potential_atk_',
    ownBuff.combat.atk_.add(
      focus.ifOn(percent(subscript(char.potential, dm.potential.atk_)))
    )
  ),
  registerBuff(
    'potential_dash_electric_resIgn_',
    potential_dash_electric_resIgn_,
    undefined,
    undefined,
    false
  ),
  registerBuff('m2_dash_dmg_', m2_dash_dmg_, undefined, undefined, false),
  // The debuff ignores Electric RES in `OnBeingHit`, which only covers direct
  // hits, and only for Harumasa (#378):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/JsonBytes/NewAbility/AvatarAbility/HarumasaAbility/Harumasa_Talent_04.json#L192-L210
  registerBuff(
    'm6_electric_resIgn_',
    ownBuff.combat.direct_resIgn_.electric.add(
      cmpGE(char.mindscape, 6, haOtoNoYa.ifOn(percent(dm.m6.electric_resIgn_)))
    )
  )
)
export default sheet
