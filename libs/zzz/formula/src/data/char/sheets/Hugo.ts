import type { NumNode } from '@genshin-optimizer/pando/engine'
import {
  cmpGE,
  cmpGT,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Hugo'
import { isStunned } from '../../common/enemy'
import {
  allBoolConditionals,
  allNumConditionals,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  team,
} from '../../util'
import { partBuffsOverride } from '../partDmg'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Hugo'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { dark_abyss_reverb, normal_enemy, charged_shot_hit } =
  allBoolConditionals(key)
const { stun_left } = allNumConditionals(key, true, 0, dm.core.stun_window3)

const ability_check = (node: NumNode | number) =>
  cmpGE(
    sum(team.common.count.withSpecialty('stun'), team.common.count.ice),
    2,
    node
  )

// At M6, the EX Special's Finishing Move triggers Totalize on an unstunned enemy
// too. The Ultimate's never does. Use with an `exSpecial` damage type:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/HugoVladAbility/HugoVlad_Talent_04.json#L74-L113
const ifExSpecialTotalize = (node: NumNode | number) =>
  isStunned.ifOn(node, cmpGE(char.mindscape, 6, node))

const core_totalize_addlMult_ = isStunned.ifOn(
  sum(
    percent(subscript(char.core, dm.core.addlMult_1)),
    prod(
      min(stun_left, dm.core.stun_window1),
      percent(subscript(char.core, dm.core.addlMult_2))
    ),
    cmpGT(
      stun_left,
      dm.core.stun_window2,
      prod(
        sum(min(stun_left, dm.core.stun_window3), -dm.core.stun_window2),
        percent(subscript(char.core, dm.core.addlMult_3))
      )
    )
  )
)

// Totalize belongs to the Finishing Move, the second of the two skills that the
// EX Special adds up. The game gives these buffs only to the last hit,
// `HugoVlad_Attack_ExSpecial_Enhance_01_AttackProperty_02_03`, and not to `_01`,
// `_02_01` or `_02_02`. Not confirmed: the dump doesn't say which skill each hit
// belongs to. The last hit is taken for the whole Finishing Move.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1291.json#L1027
// DMG Bonus of the Additional Ability:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/HugoVladAbility/HugoVlad_MathSkill.json#L73-L124
const ability_exSpecial_dmg_ = ownBuff.combat.dmg_.addWithDmgType(
  'exSpecial',
  ability_check(ifExSpecialTotalize(dm.ability.totalize_dmg_))
)
// CRIT Rate and CRIT DMG of Mindscape 1:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/HugoVladAbility/HugoVlad_UniqueSkill.json#L776-L889
const m1_exSpecial_crit_ = ownBuff.combat.crit_.addWithDmgType(
  'exSpecial',
  cmpGE(
    char.mindscape,
    1,
    ifExSpecialTotalize(dark_abyss_reverb.ifOn(dm.m1.crit_))
  )
)
const m1_exSpecial_crit_dmg_ = ownBuff.combat.crit_dmg_.addWithDmgType(
  'exSpecial',
  cmpGE(
    char.mindscape,
    1,
    ifExSpecialTotalize(dark_abyss_reverb.ifOn(dm.m1.crit_dmg_))
  )
)
// DEF ignore of Mindscape 2:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/HugoVladAbility/HugoVlad_Talent_02.json#L10-L57
const m2_exSpecial_defIgn_ = ownBuff.combat.defIgn_.addWithDmgType(
  'exSpecial',
  cmpGE(char.mindscape, 2, ifExSpecialTotalize(dm.m2.defIgn_))
)
// DMG Bonus of Mindscape 6:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/HugoVladAbility/HugoVlad_Talent_04.json#L52-L92
const m6_exSpecial_dmg_ = ownBuff.combat.dmg_.addWithDmgType(
  'exSpecial',
  cmpGE(char.mindscape, 6, ifExSpecialTotalize(dm.m6.totalize_dmg_))
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic hits 1-3 are physical: the game groups them under the same element as
    // the Dash Attack (HakushinData c89ce79, character/1291.json:1694-1700)
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackDarkAbyssQuartet',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackDarkAbyssQuartet',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackDarkAbyssQuartet',
      2,
      { damageType1: 'basic' },
      'atk'
    ),
    // Dash Attack is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackPhantasmShatter',
      0,
      { damageType1: 'dash' },
      'atk'
    ),
    partBuffsOverride(
      dm,
      'special',
      'EXSpecialAttackSoulHunterPunishment',
      0,
      { attribute: 'ice', damageType1: 'exSpecial' },
      1,
      ...ability_exSpecial_dmg_,
      ...m1_exSpecial_crit_,
      ...m1_exSpecial_crit_dmg_,
      ...m2_exSpecial_defIgn_,
      ...m6_exSpecial_dmg_
    ),
    // Skill text, for the held shots after Dodge Counter and Quick Assist: "The shot
    // is considered a Basic Attack, with its DMG treated as Basic Attack DMG."
    ...[1, 2].flatMap((hit) => [
      dmgDazeAndAnomOverride(
        dm,
        'dodge',
        'DodgeCounterPhantasmSlash',
        hit,
        { ...baseTag, damageType1: 'basic' },
        'atk'
      ),
      dmgDazeAndAnomOverride(
        dm,
        'assist',
        'QuickAssistElegy',
        hit,
        { ...baseTag, damageType1: 'basic' },
        'atk'
      ),
    ])
  ),

  // Buffs
  registerBuff(
    'core_crit_',
    ownBuff.combat.crit_.add(dark_abyss_reverb.ifOn(dm.core.crit_))
  ),
  registerBuff(
    'core_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(dark_abyss_reverb.ifOn(dm.core.crit_dmg_))
  ),
  registerBuff(
    'core_atk',
    ownBuff.combat.atk.add(
      cmpGE(
        team.common.count.withSpecialty('stun'),
        2,
        subscript(char.core, dm.core.atk2),
        cmpGE(
          team.common.count.withSpecialty('stun'),
          1,
          subscript(char.core, dm.core.atk1)
        )
      )
    )
  ),
  registerBuff(
    'core_exSpecial_addlMult_',
    ownBuff.combat.addlMult_.addWithDmgType(
      'exSpecial',
      core_totalize_addlMult_
    )
  ),
  registerBuff(
    'core_ult_addlMult_',
    ownBuff.combat.addlMult_.addWithDmgType('ult', core_totalize_addlMult_)
  ),
  registerBuff(
    'core_exSpecial_dazeInc_',
    ownBuff.combat.dazeInc_.addWithDmgType(
      'exSpecial',
      isStunned.ifOff(dm.core.dazeInc_)
    )
  ),
  registerBuff(
    'ability_chain_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'chain',
      ability_check(
        sum(
          normal_enemy.ifOn(percent(dm.ability.chain_dmg_normal_enemies)),
          percent(dm.ability.chain_dmg_)
        )
      )
    )
  ),
  registerBuff(
    'ability_exSpecial_dmg_',
    ability_exSpecial_dmg_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'ability_ult_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'ult',
      ability_check(isStunned.ifOn(dm.ability.totalize_dmg_))
    )
  ),
  registerBuff(
    'm1_exSpecial_crit_',
    m1_exSpecial_crit_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'm1_exSpecial_crit_dmg_',
    m1_exSpecial_crit_dmg_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'm1_ult_crit_',
    ownBuff.combat.crit_.addWithDmgType(
      'ult',
      cmpGE(
        char.mindscape,
        1,
        isStunned.ifOn(dark_abyss_reverb.ifOn(dm.m1.crit_))
      )
    )
  ),
  registerBuff(
    'm1_ult_crit_dmg_',
    ownBuff.combat.crit_dmg_.addWithDmgType(
      'ult',
      cmpGE(
        char.mindscape,
        1,
        isStunned.ifOn(dark_abyss_reverb.ifOn(dm.m1.crit_dmg_))
      )
    )
  ),
  registerBuff(
    'm2_exSpecial_defIgn_',
    m2_exSpecial_defIgn_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'm2_ult_defIgn_',
    ownBuff.combat.defIgn_.addWithDmgType(
      'ult',
      cmpGE(char.mindscape, 2, isStunned.ifOn(dm.m2.defIgn_))
    )
  ),
  // The debuff ignores Ice RES in `OnBeingHit`, which only covers direct hits,
  // and only for Hugo (#378):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/JsonBytes/NewAbility/AvatarAbility/HugoVladAbility/HugoVlad_Talent_03.json#L37-L55
  registerBuff(
    'm4_ice_resIgn_',
    ownBuff.combat.direct_resIgn_.ice.add(
      cmpGE(char.mindscape, 4, charged_shot_hit.ifOn(dm.m4.ice_resIgn_))
    )
  ),
  registerBuff(
    'm6_exSpecial_dmg_',
    m6_exSpecial_dmg_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'm6_ult_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'ult',
      cmpGE(char.mindscape, 6, isStunned.ifOn(dm.m6.totalize_dmg_))
    )
  ),
  registerBuff(
    'm6_exSpecial_addlMult_',
    ownBuff.combat.addlMult_.addWithDmgType(
      'exSpecial',
      cmpGE(char.mindscape, 6, isStunned.ifOff(dm.m6.addlMult_))
    )
  )
)
export default sheet
