import { cmpGE, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/ZhuYuan'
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
  entriesForChar,
  getBaseTag,
  mindscapeGate,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'ZhuYuan'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { ex_chain_ult_used, suppresive_mode } = allBoolConditionals(key)
const { shotshells_hit } = allNumConditionals(key, true, 0, dm.m2.stacks)

const core_dmg_ = ownBuff.combat.common_dmg_.add(
  sum(
    percent(subscript(char.core, dm.core.dmg_)),
    isStunned.ifOn(percent(subscript(char.core, dm.core.add_dmg_)))
  )
)

const m2_basic_dash_ether_dmg_ = ownBuff.combat.dmg_.ether.add(
  cmpGE(
    char.mindscape,
    2,
    prod(shotshells_hit, percent(dm.m2.basic_dash_ether_dmg_))
  )
)

const m4_basic_dash_ether_res_ign_ = ownBuff.combat.resIgn_.ether.add(
  cmpGE(char.mindscape, 4, dm.m4.basic_dash_ether_res_ign_)
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic Attack: Don't Move! counts as Physical in full. Its 2nd, 4th and 5th
    // hits build up Ether Anomaly, so at least part of their DMG is Ether (see the
    // combat logs in #519). Whether they are all Ether or mixed is unverified (#466).
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1241.json#L261
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1241.json#L299-L397
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackDontMove',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackDontMove',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackDontMove',
      2,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackDontMove',
      3,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackDontMove',
      4,
      { damageType1: 'basic' },
      'atk'
    ),
    // Basic Please Do Not Resist 1-3 is physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackPleaseDoNotResist',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackPleaseDoNotResist',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackPleaseDoNotResist',
      2,
      { damageType1: 'basic' },
      'atk'
    ),
    // Dash Attack Overwhelming Firepower 1 is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackOverwhelmingFirepower',
      0,
      { damageType1: 'dash' },
      'atk'
    ),
    // Per-hit buffs
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackPleaseDoNotResist',
      3,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      core_dmg_,
      m2_basic_dash_ether_dmg_,
      m4_basic_dash_ether_res_ign_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackPleaseDoNotResist',
      4,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      core_dmg_,
      m2_basic_dash_ether_dmg_,
      m4_basic_dash_ether_res_ign_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackPleaseDoNotResist',
      5,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      core_dmg_,
      m2_basic_dash_ether_dmg_,
      m4_basic_dash_ether_res_ign_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackOverwhelmingFirepower',
      1,
      { ...baseTag, damageType1: 'dash' },
      'atk',
      undefined,
      core_dmg_,
      m2_basic_dash_ether_dmg_,
      m4_basic_dash_ether_res_ign_
    )
  ),

  // Assist Follow-Up: Defensive Counter keeps its generated Ether attribute. It
  // deals Physical DMG and Ether DMG from one multiplier, and the split is
  // unverified (#466). It misses no buff: the Core Passive, Mindscape 2 and
  // Mindscape 4 only cover the Enhanced Shotshells, not its hits.
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1241.json#L1436
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1241.json#L1498-L1524
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/ZhuYuanAbility/ZhuYuan_UniqueSkill.json#L31-L94
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/ZhuYuanAbility/ZhuYuan_Talent_02.json#L185-L210
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/ZhuYuanAbility/ZhuYuan_Talent_03.json#L29-L54
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/ZhuYuanAbility/ZhuYuan_AssaultAid_Bullet_Blow_Ground.json#L52

  // Mindscape 6 custom damage: one of the 4 bullets
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1241.json#L1812
  ...customDmg(
    'm6_ether_afterglow',
    { ...baseTag, damageType1: 'elemental' },
    ...mindscapeGate(6, statScaledBaseDmg(own.final.atk, dm.m6.dmg))
  ),

  // Buffs
  registerBuff('core_dmg_', core_dmg_, undefined, undefined, false),
  registerBuff(
    'ability_crit_',
    ownBuff.combat.crit_.add(
      cmpGE(
        sum(
          team.common.count.withSpecialty('support'),
          team.common.count.withFaction(
            'CriminalInvestigationSpecialResponseTeam'
          )
        ),
        2,
        ex_chain_ult_used.ifOn(dm.ability.crit_)
      )
    )
  ),
  registerBuff(
    'm2_dmg_red_',
    ownBuff.combat.dmg_red_.add(
      cmpGE(char.mindscape, 2, suppresive_mode.ifOn(dm.m2.dmg_red_))
    )
  ),
  registerBuff(
    'm2_basic_dash_ether_dmg_',
    m2_basic_dash_ether_dmg_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'm4_basic_dash_ether_res_ign_',
    m4_basic_dash_ether_res_ign_,
    undefined,
    undefined,
    false
  )
)
export default sheet
