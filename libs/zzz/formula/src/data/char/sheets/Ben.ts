import { cmpGE, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Ben'
import {
  allBoolConditionals,
  customShield,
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

const key: CharacterKey = 'Ben'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { shieldOn, enemyBlocked, attackLaunched } = allBoolConditionals(key)

const m4_dmg_ = ownBuff.combat.common_dmg_.add(
  cmpGE(char.mindscape, 4, enemyBlocked.ifOn(percent(dm.m4.dmg_)))
)

// The game adds this DEF to the Base DMG of both Block Counters
// (`Actor_AddedAttackDelta`), so it takes each hit's attribute, damage type and
// bonuses, including Mindscape 4's:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/BenAbility/Ben_Talent_02.json#L12-L42
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/BenAbility/Ben_BlockManager.json#L134-L158
// The 300% is from HakushinData:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1121.json#L1533
// The game file adds 150% per hit event and lists three for the EX Block
// Counter, which would be 450% if all of them hit (unverified, #466).
const m2_blockCounter_flat_dmg = ownBuff.combat.flat_dmg.add(
  cmpGE(char.mindscape, 2, prod(own.final.def, percent(dm.m2.dmg)))
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic attack is physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackDebtReconciliation',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackDebtReconciliation',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackDebtReconciliation',
      2,
      { damageType1: 'basic' },
      'atk'
    ),
    // Dash attack is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackIncomingExpense',
      0,
      { damageType1: 'dash' },
      'atk'
    ),
    // Special is physical
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackFiscalFist',
      0,
      { damageType1: 'special' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackFiscalFist',
      1,
      { damageType1: 'special' },
      'atk',
      undefined,
      m2_blockCounter_flat_dmg,
      m4_dmg_
    ),
    // Per-hit buffs
    // The Block Counter is one of the EX Special Attack's own DMG rows:
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1121.json#L714-L819
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackCashflowCounter',
      2,
      { ...baseTag, damageType1: 'exSpecial' },
      'atk',
      undefined,
      m2_blockCounter_flat_dmg,
      m4_dmg_
    )
  ),

  ...customShield('special_shield', prod(own.final.hp, percent(0.16))), // No data in dm
  ...customShield(
    'core_shield',
    sum(
      prod(own.final.def, percent(subscript(char.core, dm.core.shield_))),
      subscript(char.core, dm.core.shield)
    )
  ),

  // Buffs
  registerBuff(
    'core_atk',
    ownBuff.initial.atk.add(
      prod(own.initial.def, percent(subscript(char.core, dm.core.atk)))
    )
  ),
  registerBuff(
    'ability_crit_',
    teamBuff.combat.crit_.add(
      cmpGE(
        sum(
          team.common.count.fire,
          team.common.count.withFaction('BelebogHeavyIndustries')
        ),
        3,
        shieldOn.ifOn(percent(dm.ability.crit_))
      )
    )
  ),
  registerBuff(
    'm1_dmg_red_',
    teamBuff.combat.dmg_red_.add(
      cmpGE(char.mindscape, 1, enemyBlocked.ifOn(percent(dm.m1.dmg_red_)))
    )
  ),
  listHitBonus('m2_blockCounter_flat_dmg', m2_blockCounter_flat_dmg, 2),
  registerBuff('m4_dmg_', m4_dmg_, undefined, undefined, false),
  registerBuff(
    'm6_basic_dazeInc_',
    ownBuff.combat.dazeInc_.addWithDmgType(
      'basic',
      cmpGE(char.mindscape, 6, attackLaunched.ifOn(percent(dm.m6.dazeInc_)))
    )
  ),
  registerBuff(
    'm6_dash_dazeInc_',
    ownBuff.combat.dazeInc_.addWithDmgType(
      'dash',
      cmpGE(char.mindscape, 6, attackLaunched.ifOn(percent(dm.m6.dazeInc_)))
    )
  ),
  registerBuff(
    'm6_dodgeCounter_dazeInc_',
    ownBuff.combat.dazeInc_.addWithDmgType(
      'dodgeCounter',
      cmpGE(char.mindscape, 6, attackLaunched.ifOn(percent(dm.m6.dazeInc_)))
    )
  )
)
export default sheet
