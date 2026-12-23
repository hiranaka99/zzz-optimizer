import {
  cmpGE,
  cmpNE,
  lookup,
  type NumNode,
  prod,
  subscript,
  sum,
  tagVal,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Lycaon'
import {
  allBoolConditionals,
  allNumConditionals,
  customShield,
  enemyDebuff,
  namedEntries,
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
  mindscapeGate,
  partShare,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Lycaon'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { exSpecial_assistFollowUp_hit, stunned_enemy_hit, glacialRush } =
  allBoolConditionals(key)
const { charged_hits } = allNumConditionals(key, true, 0, dm.m6.stacks)
const { durationLeft } = allNumConditionals(
  key,
  true,
  0,
  dm.core.encirclePreyDuration
)

// Potential Lv. 1 replaces the Core Passive and the Additional Ability:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1141.json#L2049-L2050
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1141.json#L2147-L2148
const enhancedKit = (value: NumNode) => cmpGE(char.potential, 1, value)

/**
 * Keeps a DMG Bonus off Anomaly, Abloom, Disorder and Vortex DMG. Luminize reads
 * its DMG Bonus without a damage type, but "deals Attribute Anomaly DMG" too:
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/noun.json#L158-L161
 */
const directOnly = (value: NumNode) =>
  cmpNE(
    tagVal('buildup'),
    'luminize',
    lookup(tagVal('damageType1'), { anomaly: 0, disorder: 0, vortex: 0 }, value)
  )

const core_basic_dazeInc_ = ownBuff.combat.dazeInc_.addWithDmgType(
  'basic',
  percent(subscript(char.core, dm.core.dazeInc_))
)
const core_assistFollowUp_dazeInc_ = ownBuff.combat.dazeInc_.addWithDmgType(
  'assistFollowUp',
  enhancedKit(prod(durationLeft, percent(dm.core.durationRemaining_dazeInc_)))
)
const dazeBonus = cmpGE(char.mindscape, 1, percent(dm.m1.dazeInc_))
const m1_dazeInc_ = ownBuff.combat.dazeInc_.add(dazeBonus)
const fullChargeBonus = cmpGE(
  char.mindscape,
  1,
  sum(percent(dm.m1.dazeInc_), percent(dm.m1.dazeInc_full_charge))
)
const m1_fullCharge_dazeInc_ = ownBuff.combat.dazeInc_.add(fullChargeBonus)
// The game lists the opening strikes (1141015) and the charged follow-up
// (1141017) as one hit. Mindscape 1 raises the Daze of the opening and of either
// follow-up by 12%, but the additional 10% only covers the charged follow-up
// (`Enhance_02`):
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1141.json#L2167
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LycaonAbility/Lycaon_Talent_01.json#L80-L123
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L5153-L5156
const thrillOfTheHunt_charged = dm.special.EXSpecialAttackThrillOfTheHunt[1]
const m1_charged_dazeInc_ = [
  ...namedEntries(
    'm1_dazeInc_',
    ownBuff.combat.dazeInc_.add(
      prod(dazeBonus, partShare(thrillOfTheHunt_charged, 0, 'daze', 'special'))
    )
  ),
  ...namedEntries(
    'm1_fullCharge_dazeInc_',
    ownBuff.combat.dazeInc_.add(
      prod(
        fullChargeBonus,
        partShare(thrillOfTheHunt_charged, 1, 'daze', 'special')
      )
    )
  ),
]

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Every other basic attack is physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackMoonHunter',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackMoonHunter',
      2,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackMoonHunter',
      4,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackMoonHunter',
      6,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackMoonHunter',
      8,
      { damageType1: 'basic' },
      'atk'
    ),
    // Dash attack is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackKeepItClean',
      0,
      { damageType1: 'dash' },
      'atk'
    ),
    // Per-hit buffs
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackMoonHunter',
      1,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      ...core_basic_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackMoonHunter',
      3,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      ...core_basic_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackMoonHunter',
      5,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      ...core_basic_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackMoonHunter',
      7,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      ...core_basic_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackMoonHunter',
      9,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      ...core_basic_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackMoonHunter',
      10,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      ...core_basic_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackThrillOfTheHunt',
      0,
      { ...baseTag, damageType1: 'exSpecial' },
      'atk',
      undefined,
      m1_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackThrillOfTheHunt',
      1,
      { ...baseTag, damageType1: 'exSpecial' },
      'atk',
      undefined,
      ...m1_charged_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'AssistFollowUpVengefulCounterattackGlacialWaltz',
      0,
      { ...baseTag, damageType1: 'assistFollowUp' },
      'atk',
      undefined,
      ...core_assistFollowUp_dazeInc_
    )
  ),

  ...customShield(
    'm4_shield',
    ...mindscapeGate(4, prod(own.final.hp, percent(dm.m4.shield)))
  ),

  // Buffs
  registerBuff(
    'core_basic_dazeInc_',
    core_basic_dazeInc_,
    undefined,
    undefined,
    false
  ),
  ...(['dodgeCounter', 'dash'] as const).flatMap((type) =>
    registerBuff(
      `core_${type}_dazeInc_`,
      ownBuff.combat.dazeInc_.addWithDmgType(
        type,
        enhancedKit(percent(subscript(char.core, dm.core.dazeInc_)))
      )
    )
  ),
  registerBuff(
    'core_assistFollowUp_dazeInc_',
    core_assistFollowUp_dazeInc_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'core_ice_resRed_',
    enemyDebuff.common.resRed_.ice.add(
      exSpecial_assistFollowUp_hit.ifOn(percent(dm.core.ice_resRed_))
    )
  ),
  // A debuff on the enemy, but the game adds it to the DMG Bonus of squad
  // members' hits of any attribute but Ice. It does so in `OnBeingHit`, which
  // only covers direct hits. The combat logs in this issue show it on no Anomaly,
  // Disorder or Vortex DMG:
  // https://github.com/hiranaka99/zzz-optimizer/issues/490
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Lycaon_UniqueSkill_Upgrade_01.json#L31-L58
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L5495-L5498
  ...(['fire', 'electric', 'ether', 'physical', 'wind'] as const).flatMap(
    (attribute) =>
      registerBuff(
        `core_${attribute}_dmg_`,
        teamBuff.combat.dmg_[attribute].add(
          directOnly(
            enhancedKit(
              exSpecial_assistFollowUp_hit.ifOn(percent(dm.core.other_dmg_))
            )
          )
        )
      )
  ),
  registerBuff(
    'ability_stun_',
    enemyDebuff.common.stun_.add(
      cmpGE(
        sum(
          team.common.count.ice,
          team.common.count.withFaction('VictoriaHousekeepingCo'),
          enhancedKit(team.common.count.withSpecialty('anomaly'))
        ),
        3,
        stunned_enemy_hit.ifOn(percent(dm.ability.stun_))
      )
    )
  ),
  // Potential Awakening: Glacial Rush. The game raises the Impact factor
  // (`BreakStunRatio`) of hits tagged Basic Attack, Dash Attack or Dodge
  // Counter. It is 0 below Potential Lv. 2. Combat log run_1794318328533_t3zbaco
  // of #490 shows it adding 0.15 to their Daze ratio at Potential Lv. 6.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Lycaon_Upgrade02.json#L36-L73
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L5400-L5478
  ...(['basic', 'dash', 'dodgeCounter'] as const).flatMap((type) =>
    registerBuff(
      `potential_${type}_impact_`,
      ownBuff.combat.impact_.addWithDmgType(
        type,
        glacialRush.ifOn(
          percent(subscript(char.potential, dm.potential.impact_))
        )
      )
    )
  ),
  registerBuff('m1_dazeInc_', m1_dazeInc_, undefined, undefined, false),
  registerBuff(
    'm1_fullCharge_dazeInc_',
    m1_fullCharge_dazeInc_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'm6_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 6, prod(charged_hits, percent(dm.m6.common_dmg_)))
    )
  )
)
export default sheet
