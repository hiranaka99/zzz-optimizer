import { cmpGE, subscript } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Anby'
import { isStunned } from '../../common/enemy'
import {
  allBoolConditionals,
  own,
  ownBuff,
  register,
  registerBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Anby'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { core_after3rdBasic, m1After4thBasicHit, m6ChargeConsumed } =
  allBoolConditionals(key)

// Covers Basic Attack: Thunderbolt, the Special Attack and the EX Special Attack
// (`Normal_04_Perfect`, `Branch_01` and `Branch_04`), up to 64% at Core F:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1011.json#L1425
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/AnbiAbility/Anbi_UniqueSkill.json#L25-L85
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L1163-L1165
const core_after3rdBasic_dazeInc_ = ownBuff.combat.dazeInc_.add(
  core_after3rdBasic.ifOn(
    subscript(own.char.core, dm.core.basic_ex_3rdHit_daze_)
  )
)

const m2_stunned_basic_dmg_ = ownBuff.combat.dmg_.addWithDmgType(
  'basic',
  cmpGE(char.mindscape, 2, isStunned.ifOn(dm.m2.dmg_))
)
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1011.json#L1451
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/AnbiAbility/Anbi_Talent_02.json#L38-L58
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L992-L994
const m2_unstunned_ex_dazeInc_ = ownBuff.combat.dazeInc_.addWithDmgType(
  'exSpecial',
  cmpGE(char.mindscape, 2, isStunned.ifOff(dm.m2.daze_))
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic 1-3 is physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackTurboVolt',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackTurboVolt',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackTurboVolt',
      2,
      { damageType1: 'basic' },
      'atk'
    ),
    // Dash attack is physical:
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1011.json#L565
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackTaserBlast',
      0,
      { damageType1: 'dash' },
      'atk'
    ),
    // Per-hit buffs
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackThunderbolt',
      0,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      core_after3rdBasic_dazeInc_,
      ...m2_stunned_basic_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackForkLightning',
      0,
      { ...baseTag, damageType1: 'special' },
      'atk',
      undefined,
      core_after3rdBasic_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackLightningBolt',
      0,
      { ...baseTag, damageType1: 'exSpecial' },
      'atk',
      undefined,
      core_after3rdBasic_dazeInc_,
      ...m2_unstunned_ex_dazeInc_
    )
  ),

  // Buffs
  registerBuff(
    'core_after3rdBasic_dazeInc_',
    core_after3rdBasic_dazeInc_,
    undefined,
    undefined,
    false
  ),
  // Energy Generation Rate, not Energy Regen. ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1011.json#L1445
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/AnbiAbility/Anbi_Talent_01.json#L40
  registerBuff(
    'm1_after4thHit_enerGenRate_',
    ownBuff.combat.enerGenRate_.add(
      cmpGE(char.mindscape, 1, m1After4thBasicHit.ifOn(dm.m1.enerGenRate_))
    )
  ),
  registerBuff(
    'm2_stunned_basic_dmg_',
    m2_stunned_basic_dmg_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'm2_unstunned_ex_dazeInc_',
    m2_unstunned_ex_dazeInc_,
    undefined,
    undefined,
    false
  ),
  // Basic Attacks and the Dash Attack (`Normal` and `Rush`) consume Charge. The
  // EX Special Attack only grants it:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1011.json#L1475
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/AnbiAbility/Anbi_Talent_04.json#L95-L249
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L1030-L1032
  ...(['basic', 'dash'] as const).flatMap((type) =>
    registerBuff(
      `m6_charge_${type}_dmg_`,
      ownBuff.combat.dmg_.addWithDmgType(
        type,
        cmpGE(char.mindscape, 6, m6ChargeConsumed.ifOn(dm.m6.dmg_))
      )
    )
  )
)
export default sheet
