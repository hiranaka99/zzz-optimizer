import {
  cmpGE,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Seth'
import {
  allBoolConditionals,
  customShield,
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

const key: CharacterKey = 'Seth'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { shield_active, chain_finish_hit } = allBoolConditionals(key)

const m2_basic_electric_anomBuildup_ =
  ownBuff.combat.anomBuildup_.electric.addWithDmgType(
    'basic',
    cmpGE(char.mindscape, 2, percent(dm.m2.electric_anomBuildup_))
  )
const m4_defensiveAssist_dazeInc_ = ownBuff.combat.dazeInc_.addWithDmgType(
  'defensiveAssist',
  cmpGE(char.mindscape, 4, percent(dm.m4.dazeInc_))
)
// The game changes the Finishing Move's own hit: it adds the combat ATK
// (`Atk_Battle`) to its Base DMG (`Actor_AddedAttackDelta`), always crits and
// raises CRIT DMG:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/SethAbility/Seth_Talent_04.json#L16-L69
// The 500% and 60% are from HakushinData:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1271.json#L1615
// The game file targets only `..._AttackProperty_02_02`. Whether `02_01` is a
// part of the Finishing Move that misses these bonuses is unverified (#466).
const m6_finishingMove_addlMult_ = ownBuff.combat.addlMult_.add(
  cmpGE(char.mindscape, 6, percent(dm.m6.dmg))
)
const m6_crit_ = ownBuff.combat.crit_.add(cmpGE(char.mindscape, 6, percent(1)))
const m6_crit_dmg_ = ownBuff.combat.crit_dmg_.add(
  cmpGE(char.mindscape, 6, percent(dm.m6.crit_dmg_))
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic attack lightning strike hits 1-3 are physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackLightningStrike',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackLightningStrike',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackLightningStrike',
      2,
      { damageType1: 'basic' },
      'atk'
    ),
    // Dash attack is electric
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackThunderAssault',
      0,
      { damageType1: 'dash' },
      'atk'
    ),
    // Per-hit buffs
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackLightningStrikeElectrified',
      0,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      ...m2_basic_electric_anomBuildup_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackLightningStrikeElectrified',
      1,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      ...m2_basic_electric_anomBuildup_,
      m6_finishingMove_addlMult_,
      m6_crit_,
      m6_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'DefensiveAssistThundershield',
      0,
      { ...baseTag, damageType1: 'defensiveAssist' },
      'atk',
      undefined,
      ...m4_defensiveAssist_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'DefensiveAssistThundershield',
      1,
      { ...baseTag, damageType1: 'defensiveAssist' },
      'atk',
      undefined,
      ...m4_defensiveAssist_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'DefensiveAssistThundershield',
      2,
      { ...baseTag, damageType1: 'defensiveAssist' },
      'atk',
      undefined,
      ...m4_defensiveAssist_dazeInc_
    )
  ),

  // The shield scales on initial ATK (`property(Attack)`):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/SethAbility/Seth_UniqueSkill.json#L48-L63
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1271.json#L1565
  ...customShield(
    'core_shield',
    min(
      prod(
        dm.core.max_shield,
        cmpGE(
          char.mindscape,
          1,
          sum(percent(dm.m1.shield_), percent(1)),
          percent(1)
        )
      ),
      prod(
        own.initial.atk,
        percent(subscript(char.core, dm.core.shield)),
        cmpGE(
          char.mindscape,
          1,
          sum(percent(dm.m1.shield_), percent(1)),
          percent(1)
        )
      )
    )
  ),

  // Buffs
  registerBuff(
    'core_anomProf',
    teamBuff.combat.anomProf.add(
      shield_active.ifOn(percent(subscript(char.core, dm.core.anomProf)))
    )
  ),
  registerBuff(
    'ability_anomBuildupRes_',
    enemyDebuff.common.anomBuildupRes_.add(
      cmpGE(
        sum(
          team.common.count.electric,
          team.common.count.withFaction(
            'CriminalInvestigationSpecialResponseTeam'
          )
        ),
        3,
        chain_finish_hit.ifOn(percent(-dm.ability.anomBuildupRes_))
      )
    )
  ),
  registerBuff(
    'm2_basic_electric_anomBuildup_',
    m2_basic_electric_anomBuildup_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'm4_defensiveAssist_dazeInc_',
    m4_defensiveAssist_dazeInc_,
    undefined,
    undefined,
    false
  ),
  listHitBonus('m6_finishingMove_addlMult_', m6_finishingMove_addlMult_, 6),
  listHitBonus('m6_crit_', m6_crit_, 6),
  listHitBonus('m6_crit_dmg_', m6_crit_dmg_, 6)
)
export default sheet
