import {
  cmpEq,
  cmpGE,
  cmpNE,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Koleda'
import {
  allBoolConditionals,
  allNumConditionals,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  target,
  team,
  teamBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  enemyStunned,
  entriesForChar,
  getBaseTag,
  listHitBonus,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Koleda'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { quick_use } = allBoolConditionals(key)
const { exSpecial_debuff } = allNumConditionals(key, true, 0, dm.ability.stacks)
const { charge } = allNumConditionals(key, true, 0, dm.m4.stacks)
const { furnaceFire } = allNumConditionals(key, true, 0, 2)

const core_dazeInc_ = ownBuff.combat.dazeInc_.add(
  percent(subscript(char.core, dm.core.dazeInc_))
)
const basic_dmg_ = ownBuff.combat.dmg_.addWithDmgType(
  'basic',
  cmpGE(char.potential, 1, prod(furnaceFire, percent(0.1)))
)
const basic_dazeInc_ = ownBuff.combat.dazeInc_.addWithDmgType(
  'basic',
  cmpGE(char.potential, 1, prod(furnaceFire, percent(0.2)))
)
// 10% from HakushinData c89ce79, character/1101.json. The game checks the same
// quick-use explosion states as Mindscape 1:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/OokumaMari_Upgrade_01.json#L140-L179
const exSpecial_dazeInc_ = ownBuff.combat.dazeInc_.addWithDmgType(
  'exSpecial',
  cmpGE(char.potential, 1, quick_use.ifOn(percent(0.1)))
)
// The Teamwork Explosion only happens on quick use after an enhanced Basic Attack
const exSpecial_teamwork_dazeInc_ = ownBuff.combat.dazeInc_.addWithDmgType(
  'exSpecial',
  cmpGE(char.potential, 1, percent(0.1))
)

// The text gives Mindscape 1's Daze to quick use of both skills (HakushinData
// c89ce79, character/1101.json), but the game gives it only to four explosion
// hits, two of them Teamwork Explosions, so the Strikes don't get it. The game
// data doesn't name quick use; that condition comes from the text.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/OokumaMariAbility/OokumaMari_Talent_01.json#L12-L56
const m1_explosion_dazeInc_ = ownBuff.combat.dazeInc_.add(
  cmpGE(char.mindscape, 1, quick_use.ifOn(percent(dm.m1.dazeInc_)))
)
// The Teamwork Explosions only happen on quick use
const m1_teamwork_dazeInc_ = ownBuff.combat.dazeInc_.add(
  cmpGE(char.mindscape, 1, percent(dm.m1.dazeInc_))
)

// The game adds this ATK to the Base DMG of the explosions
// (`Actor_AddedAttackDelta`). The Chain Attack and the regular Ultimate split
// it between three explosions and the Teamwork Ultimate gets it on its last
// hit, so each hit row gets the full amount:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/OokumaMariAbility/OokumaMari_Talent_04.json#L16-L69
const m6_explosion_addlMult_ = ownBuff.combat.addlMult_.add(
  cmpGE(char.mindscape, 6, percent(dm.m6.dmg))
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic Attack 1-4 hits are physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackSmashNBash',
      0,
      { damageType1: 'basic', skillType1: 'basicSkill' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackSmashNBash',
      1,
      { damageType1: 'basic', skillType1: 'basicSkill' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackSmashNBash',
      2,
      { damageType1: 'basic', skillType1: 'basicSkill' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackSmashNBash',
      3,
      { damageType1: 'basic', skillType1: 'basicSkill' },
      'atk'
    ),
    // Dash Attack is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackTremble',
      0,
      { damageType1: 'dash', skillType1: 'dodgeSkill' },
      'atk'
    ),
    // Per-hit buffs
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackSmashNBash',
      4,
      { ...baseTag, damageType1: 'basic', skillType1: 'basicSkill' },
      'atk',
      undefined,
      core_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackSmashNBash',
      5,
      { ...baseTag, damageType1: 'basic', skillType1: 'basicSkill' },
      'atk',
      undefined,
      core_dazeInc_,
      ...basic_dmg_,
      ...basic_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackSmashNBash',
      6,
      { ...baseTag, damageType1: 'basic', skillType1: 'basicSkill' },
      'atk',
      undefined,
      core_dazeInc_,
      ...basic_dmg_,
      ...basic_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackHammerTime',
      1,
      { ...baseTag, damageType1: 'special', skillType1: 'specialSkill' },
      'atk',
      undefined,
      m1_explosion_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackHammerTime',
      2,
      { ...baseTag, damageType1: 'special', skillType1: 'specialSkill' },
      'atk',
      undefined,
      m1_teamwork_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackBoilingFurnace',
      1,
      { ...baseTag, damageType1: 'exSpecial', skillType1: 'specialSkill' },
      'atk',
      undefined,
      ...exSpecial_dazeInc_,
      m1_explosion_dazeInc_,
      m6_explosion_addlMult_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackBoilingFurnace',
      2,
      { ...baseTag, damageType1: 'exSpecial', skillType1: 'specialSkill' },
      'atk',
      undefined,
      ...exSpecial_teamwork_dazeInc_,
      m1_teamwork_dazeInc_,
      m6_explosion_addlMult_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'ChainAttackNaturalDisaster',
      0,
      { ...baseTag, damageType1: 'chain', skillType1: 'chainSkill' },
      'atk',
      undefined,
      m6_explosion_addlMult_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'UltimateHammerquake',
      0,
      { ...baseTag, damageType1: 'ult', skillType1: 'chainSkill' },
      'atk',
      undefined,
      m6_explosion_addlMult_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'UltimateHammerquake',
      1,
      { ...baseTag, damageType1: 'ult', skillType1: 'chainSkill' },
      'atk',
      undefined,
      m6_explosion_addlMult_
    )
  ),

  // Buffs
  listHitBonus('m6_explosion_addlMult_', m6_explosion_addlMult_, 6),
  registerBuff('basic_dmg_', basic_dmg_, undefined, undefined, false),
  registerBuff('basic_dazeInc_', basic_dazeInc_, undefined, undefined, false),
  registerBuff(
    'basic_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      cmpGE(char.potential, 1, cmpGE(furnaceFire, 1, percent(0.35)))
    ),
    undefined,
    true
  ),
  registerBuff(
    'exSpecial_dazeInc_',
    exSpecial_dazeInc_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'exSpecial_teamwork_dazeInc_',
    exSpecial_teamwork_dazeInc_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'core_exSpecial_dazeInc_',
    ownBuff.combat.dazeInc_.addWithDmgType(
      'exSpecial',
      percent(subscript(char.core, dm.core.dazeInc_))
    )
  ),
  registerBuff('core_dazeInc_', core_dazeInc_, undefined, undefined, false),
  registerBuff(
    'ability_chain_dmg_',
    teamBuff.combat.dmg_.addWithDmgType(
      'chain',
      cmpGE(
        sum(
          team.common.count.fire,
          team.common.count.withFaction('BelebogHeavyIndustries'),
          team.common.count.withSpecialty('rupture'),
          // Only the enhanced kit counts Armorers (HakushinData c89ce79,
          // character/1101.json, Passive 1101501-1101514)
          cmpGE(char.potential, 1, team.common.count.withSpecialty('armorer'))
        ),
        3,
        cmpGE(
          enemyStunned(key),
          1,
          prod(exSpecial_debuff, percent(dm.ability.chain_dmg_))
        )
      )
    )
  ),
  registerBuff(
    'potential_laceration_dmg_',
    teamBuff.combat.laceration_dmg_.add(
      cmpEq(
        target.char.specialty,
        'armorer',
        percent(subscript(char.potential, dm.potential.laceration_dmg_))
      )
    ),
    undefined,
    true
  ),
  registerBuff(
    'potential_crit_dmg_',
    teamBuff.combat.crit_dmg_.add(
      cmpNE(
        target.char.specialty,
        'armorer',
        percent(subscript(char.potential, dm.potential.crit_dmg_))
      )
    ),
    undefined,
    true
  ),
  listHitBonus('m1_explosion_dazeInc_', m1_explosion_dazeInc_, 1),
  listHitBonus('m1_teamwork_dazeInc_', m1_teamwork_dazeInc_, 1),
  registerBuff(
    'm4_chain_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'chain',
      cmpGE(char.mindscape, 4, prod(charge, percent(dm.m4.chain_ult_dmg_)))
    )
  ),
  registerBuff(
    'm4_ult_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'ult',
      cmpGE(char.mindscape, 4, prod(charge, percent(dm.m4.chain_ult_dmg_)))
    )
  )
)
export default sheet
