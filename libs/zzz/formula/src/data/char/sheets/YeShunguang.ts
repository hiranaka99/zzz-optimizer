import { cmpGE, subscript } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/YeShunguang'
import { own, ownBuff, percent, register, registerBuff } from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  listHitBonus,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'YeShunguang'
const baseTag = getBaseTag(data_gen)

const { char } = own

const core_veilVulnerabilityCap_ = ownBuff.combat.veilVulnerabilityCap_.add(
  percent(
    cmpGE(
      char.mindscape,
      4,
      dm.m4.vulnerabilityBonusCap_,
      dm.core.veilVulnerabilityCap_
    )
  )
)
const m2_exSpecial_defIgn_ = ownBuff.combat.defIgn_.addWithDmgType(
  'exSpecial',
  cmpGE(char.mindscape, 2, percent(dm.m2.defIgn_))
)
const m2_ult_defIgn_ = ownBuff.combat.defIgn_.addWithDmgType(
  'ult',
  cmpGE(char.mindscape, 2, percent(dm.m2.defIgn_))
)
// The game adds this ATK (`Atk_Battle`) to the Base DMG of the last hit of
// Return to Dust and of Cleaving Heavens (`Actor_AddedAttackDelta`), so it takes
// each hit's damage type, Veil Vulnerability and DEF ignore. Zhenzhen is Ye
// Shunguang's internal name:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Zhenzhen_Talent_04.json#L100-L141
// The 1,500% is from HakushinData:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1431.json#L2706
const m6_lastHit_addlMult_ = ownBuff.combat.addlMult_.add(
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
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackEnlightenedMindSplittingCurrents',
      0,
      { ...baseTag, damageType1: 'basic', skillType1: 'basicSkill' },
      'atk',
      undefined,
      core_veilVulnerabilityCap_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackEnlightenedMindSplittingCurrents',
      1,
      { ...baseTag, damageType1: 'basic', skillType1: 'basicSkill' },
      'atk',
      undefined,
      core_veilVulnerabilityCap_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackEnlightenedMindSplittingCurrents',
      2,
      { ...baseTag, damageType1: 'basic', skillType1: 'basicSkill' },
      'atk',
      undefined,
      core_veilVulnerabilityCap_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackEnlightenedMindSkywardAscent',
      0,
      { ...baseTag, damageType1: 'basic', skillType1: 'basicSkill' },
      'atk',
      undefined,
      core_veilVulnerabilityCap_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackEnlightenedMindSunderlightMaximum',
      0,
      { ...baseTag, damageType1: 'basic', skillType1: 'basicSkill' },
      'atk',
      undefined,
      core_veilVulnerabilityCap_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackEnlightenedMindSunderlight',
      0,
      { ...baseTag, damageType1: 'basic', skillType1: 'basicSkill' },
      'atk',
      undefined,
      core_veilVulnerabilityCap_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackEnlightenedMindSunderlight',
      1,
      { ...baseTag, damageType1: 'basic', skillType1: 'basicSkill' },
      'atk',
      undefined,
      core_veilVulnerabilityCap_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackEnlightenedMindSunderlightAnnihilation',
      0,
      { ...baseTag, damageType1: 'basic', skillType1: 'basicSkill' },
      'atk',
      undefined,
      core_veilVulnerabilityCap_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackEnlightenedMindSunderlightAnnihilation',
      1,
      { ...baseTag, damageType1: 'basic', skillType1: 'basicSkill' },
      'atk',
      undefined,
      core_veilVulnerabilityCap_
    ),

    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'QuickAssistEnlightenedMindTacticalSupport',
      0,
      { ...baseTag, damageType1: 'quickAssist', skillType1: 'assistSkill' },
      'atk',
      undefined,
      core_veilVulnerabilityCap_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'AssistFollowUpEnlightenedMindUnification',
      0,
      { ...baseTag, damageType1: 'assistFollowUp', skillType1: 'assistSkill' },
      'atk',
      undefined,
      core_veilVulnerabilityCap_
    ),

    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackEnlightenedMindCleanExit',
      0,
      { ...baseTag, damageType1: 'special', skillType1: 'specialSkill' },
      'atk',
      undefined,
      core_veilVulnerabilityCap_
    ),
    // One Sword Force and all six
    ...[0, 1].map((hit) =>
      dmgDazeAndAnomOverride(
        dm,
        'special',
        'EXSpecialAttackEnlightenedMindSoaringLight',
        hit,
        { ...baseTag, damageType1: 'exSpecial', skillType1: 'specialSkill' },
        'atk',
        undefined,
        core_veilVulnerabilityCap_,
        ...m2_exSpecial_defIgn_
      )
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackEnlightenedMindReturnToDust',
      0,
      { ...baseTag, damageType1: 'exSpecial', skillType1: 'specialSkill' },
      'atk',
      undefined,
      core_veilVulnerabilityCap_,
      m6_lastHit_addlMult_
    ),

    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'UltimateChasingStorms',
      0,
      { ...baseTag, damageType1: 'ult', skillType1: 'chainSkill' },
      'atk',
      undefined,
      core_veilVulnerabilityCap_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'ChainAttackEnlightenedMindLureThunder',
      0,
      { ...baseTag, damageType1: 'chain', skillType1: 'chainSkill' },
      'atk',
      undefined,
      core_veilVulnerabilityCap_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'UltimateCleavingHeavens',
      0,
      { ...baseTag, damageType1: 'ult', skillType1: 'chainSkill' },
      'atk',
      undefined,
      core_veilVulnerabilityCap_,
      ...m2_ult_defIgn_,
      m6_lastHit_addlMult_
    )
  ),

  // Buffs
  registerBuff(
    'core_veilVulnerabilityCap_',
    core_veilVulnerabilityCap_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'core_crit_',
    ownBuff.combat.crit_.add(percent(subscript(char.core, dm.core.crit_)))
  ),
  registerBuff(
    'core_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      percent(subscript(char.core, dm.core.common_dmg_))
    )
  ),
  registerBuff(
    'm1_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 1, percent(dm.m1.common_dmg_))
    )
  ),
  // The game ignores DEF in `OnHitOther`, which only covers direct hits (#378).
  // Zhenzhen is Ye Shunguang's internal name:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Zhenzhen_UniqueSkill.json#L505-L518
  registerBuff(
    'm1_defIgn_',
    ownBuff.combat.direct_defIgn_.add(
      cmpGE(char.mindscape, 1, percent(dm.m1.defIgn_))
    )
  ),
  registerBuff(
    'm2_exSpecial_defIgn_',
    m2_exSpecial_defIgn_,
    undefined,
    undefined,
    false
  ),
  registerBuff('m2_ult_defIgn_', m2_ult_defIgn_, undefined, undefined, false),
  listHitBonus('m6_lastHit_addlMult_', m6_lastHit_addlMult_, 6)
)
export default sheet
