import type { NumNode } from '@genshin-optimizer/pando/engine'
import { cmpGE, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Soldier11'
import { isStunned } from '../../common/enemy'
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
  enhancedAttackGate,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Soldier11'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { fireSuppression_triggered, fireSuppression_4th_hit, charge_consumed } =
  allBoolConditionals(key)
const { m2_stacks } = allNumConditionals(key, true, 0, dm.m2.stacks)

const ability_check = (a: number | NumNode) =>
  cmpGE(
    sum(
      team.common.count.fire,
      team.common.count.withFaction('NewEriduDefenseForce')
    ),
    3,
    a
  )

const core_common_dmg_ = ownBuff.combat.common_dmg_.add(
  percent(subscript(char.core, dm.core.common_dmg_))
)
// Fire Suppression only grants the stacks. They raise every hit tagged Basic
// Attack, Dash Attack or Dodge Counter:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LonginusAbility/Longinus_Talent_02.json#L124-L170
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1041.json#L1891
const m2_dmg_ = cmpGE(
  char.mindscape,
  2,
  prod(m2_stacks, percent(dm.m2.common_dmg_))
)
const m6_fire_resIgn_ = ownBuff.combat.resIgn_.fire.add(
  cmpGE(char.mindscape, 6, charge_consumed.ifOn(dm.m6.fire_resIgn_))
)
// The Core Passive lists the hits it covers, among them both versions of the 5th
// hit (`Enhance_05` and `Enhance_05_Lv3`) and its additional DMG (`Extra_01`). It
// leaves out two events of a bullet, but the dump doesn't show what fires it:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LonginusAbility/Longinus_UniqueSkill.json#L25-L72
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Longinus_Normal_Attack_05_Bullet_02.json#L59-L66
// Mindscape 6 covers Basic and Dash Attack hits once Fire Suppression consumes a
// Charge:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LonginusAbility/Longinus_Talent_04.json#L182-L234
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LonginusAbility/Longinus_Talent_04.json#L271-L314
// The dump applies it to the last strikes of the 5th hit and to its additional DMG
// without a Charge check. The text asks for Charge, so those rows do too:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LonginusAbility/Longinus_Talent_04.json#L108-L130
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1041.json#L1915
const fireSuppressionBuffs = [core_common_dmg_, m6_fire_resIgn_]

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic Attack Warmup Sparks is physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackWarmupSparks',
      0,
      { damageType1: 'basic' },
      'atk',
      undefined
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackWarmupSparks',
      1,
      { damageType1: 'basic' },
      'atk',
      undefined
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackWarmupSparks',
      2,
      { damageType1: 'basic' },
      'atk',
      undefined
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackWarmupSparks',
      3,
      { damageType1: 'basic' },
      'atk',
      undefined
    ),
    // Dash Attack Blazing Fire is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackBlazingFire',
      0,
      { damageType1: 'dash' },
      'atk',
      undefined
    ),
    // Per-hit buffs
    ...([0, 1, 2, 3] as const).map((hit) =>
      dmgDazeAndAnomOverride(
        dm,
        'basic',
        'BasicAttackFireSuppression',
        hit,
        { ...baseTag, damageType1: 'basic' },
        'atk',
        undefined,
        ...fireSuppressionBuffs
      )
    ),
    // Potential Lv. 1 adds the 5th-hit rows and Fire Assault:
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1041.json#L600-L677
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1041.json#L838-L891
    ...([4, 5, 6] as const).map((hit) =>
      dmgDazeAndAnomOverride(
        dm,
        'basic',
        'BasicAttackFireSuppression',
        hit,
        { ...baseTag, damageType1: 'basic' },
        'atk',
        ...enhancedAttackGate(),
        ...fireSuppressionBuffs
      )
    ),
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackFireSuppression',
      0,
      { ...baseTag, damageType1: 'dash' },
      'atk',
      undefined,
      ...fireSuppressionBuffs
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFireAssault',
      0,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      ...enhancedAttackGate()
    )
  ),

  // Buffs
  registerBuff(
    'core_common_dmg_',
    core_common_dmg_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'ability_fire_dmg_',
    ownBuff.combat.dmg_.fire.add(
      ability_check(
        sum(
          dm.ability.fire_dmg_,
          isStunned.ifOn(dm.ability.fire_dmg_additional)
        )
      )
    )
  ),
  registerBuff(
    'ability_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      ability_check(percent(subscript(char.potential, dm.potential.crit_dmg_)))
    )
  ),
  // Listed once, and applied per damage type
  registerBuff(
    'm2_common_dmg_',
    ownBuff.combat.common_dmg_.add(m2_dmg_),
    undefined,
    undefined,
    false
  ),
  ...namedEntries(
    'm2_common_dmg_',
    ...(['basic', 'dash', 'dodgeCounter'] as const).map((type) =>
      ownBuff.combat.dmg_.addWithDmgType(type, m2_dmg_)
    )
  ),
  registerBuff(
    'm4_dmg_red_',
    ownBuff.combat.dmg_red_.add(
      cmpGE(
        char.mindscape,
        4,
        fireSuppression_triggered.ifOn(
          fireSuppression_4th_hit.ifOn(percent(1), dm.m4.dmg_red_)
        )
      )
    )
  ),
  registerBuff('m6_fire_resIgn_', m6_fire_resIgn_, undefined, undefined, false)
)
export default sheet
