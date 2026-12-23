import { cmpGE, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Manato'
import {
  allBoolConditionals,
  allNumConditionals,
  customHeal,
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
  entriesForChar,
  getBaseTag,
  partShare,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Manato'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { consumingHp_consecutiveStrikes, moltenEdge } = allBoolConditionals(key)
const { hpTallied } = allNumConditionals(
  key,
  true,
  0,
  dm.m1.max_dmg_ / dm.m1.assist_basic_fire_dmg_
)
const { assistFollowUpHitsEnemy } = allNumConditionals(
  key,
  true,
  0,
  dm.m6.stacks
)

const core_crit_dmg = consumingHp_consecutiveStrikes.ifOn(
  percent(subscript(char.core, dm.core.crit_dmg_))
)
const core_basic_crit_dmg_ = ownBuff.combat.crit_dmg_.addWithDmgType(
  'basic',
  core_crit_dmg
)
const core_assistFollowUp_crit_dmg_ = ownBuff.combat.crit_dmg_.addWithDmgType(
  'assistFollowUp',
  core_crit_dmg
)
// The game limits it to the consecutive slashes, the second part of the row.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Norano_UniqueSkill.json#L251-L265
const comboMaximum_crit_dmg_ = namedEntries(
  'core_assistFollowUp_crit_dmg_',
  ownBuff.combat.crit_dmg_.add(
    prod(
      core_crit_dmg,
      partShare(
        dm.assist.AssistFollowUpLoneShadowBreakingFang[1],
        1,
        'dmg',
        'assist'
      )
    )
  )
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Without Scorchwind the hits are Physical. The Scorchwind rows count as Fire
    // in full. They also contain a skill of the Physical rows (1441001, 1441002
    // and 1441004), and it is not confirmed that Scorchwind turns that part to Fire.
    ...[0, 1, 2].map((hit) =>
      dmgDazeAndAnomOverride(
        dm,
        'basic',
        'BasicAttackBlazingWindSlash',
        hit,
        { damageType1: 'basic' },
        'atk'
      )
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackBlazingWindMistySlash',
      0,
      { ...baseTag, damageType1: 'basic' },
      'sheerForce',
      undefined,
      ...core_basic_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackBlazingWindMistySlash',
      1,
      { ...baseTag, damageType1: 'basic' },
      'sheerForce',
      undefined,
      ...core_basic_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackBlazingWindMistySlash',
      2,
      { ...baseTag, damageType1: 'basic' },
      'sheerForce',
      undefined,
      ...core_basic_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackBlazingWindMistySlash',
      3,
      { ...baseTag, damageType1: 'basic' },
      'sheerForce',
      undefined,
      ...core_basic_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackRadiantBladeZanshin',
      0,
      { damageType1: 'dash' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'AssistFollowUpLoneShadowBreakingFang',
      1,
      { ...baseTag, damageType1: 'assistFollowUp' },
      'sheerForce',
      undefined,
      ...comboMaximum_crit_dmg_
    )
  ),

  // Heals 33% of Max HP on activation. The dump has the action, with a
  // placeholder number; the skill text has the real one.
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1441.json#L1176
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Norano_FirePointControl.json#L51-L82
  customHeal('exSpecial_heal', prod(own.final.hp, percent(0.33))),
  // Per stack of Remnant Flame. A Misty Slash or consecutive slash below 100%
  // HP consumes one.
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1441.json#L1972
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Norano_MathSkill.json#L22-L43
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Norano_UniqueSkill.json#L313-L341
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Norano_UniqueSkill.json#L380-L408
  customHeal(
    'ability_heal',
    cmpGE(
      sum(
        team.common.count.withSpecialty('support'),
        team.common.count.withSpecialty('stun')
      ),
      1,
      prod(own.final.hp, percent(dm.ability.healing))
    )
  ),

  // Buffs
  registerBuff(
    'core_basic_crit_dmg_',
    core_basic_crit_dmg_,
    undefined,
    false,
    false
  ),
  registerBuff(
    'core_assistFollowUp_crit_dmg_',
    core_assistFollowUp_crit_dmg_,
    undefined,
    false,
    false
  ),
  registerBuff(
    'core_crit_',
    ownBuff.combat.crit_.add(moltenEdge.ifOn(percent(dm.core.crit_)))
  ),
  registerBuff(
    'core_fire_dmg_',
    ownBuff.combat.dmg_.fire.add(
      moltenEdge.ifOn(percent(subscript(char.core, dm.core.fire_dmg_)))
    )
  ),
  registerBuff(
    'm1_assistFollowUp_fire_dmg_',
    ownBuff.combat.dmg_.fire.addWithDmgType(
      'assistFollowUp',
      cmpGE(
        char.mindscape,
        1,
        prod(hpTallied, percent(dm.m1.assist_basic_fire_dmg_))
      )
    )
  ),
  registerBuff(
    'm1_basic_fire_dmg_',
    ownBuff.combat.dmg_.fire.addWithDmgType(
      'basic',
      cmpGE(
        char.mindscape,
        1,
        prod(hpTallied, percent(dm.m1.assist_basic_fire_dmg_))
      )
    )
  ),
  // The game ignores Fire RES in `OnHitOther`, which only covers direct hits
  // (#378). Norano is Manato's internal name:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Norano_Talent_02.json#L43-L53
  registerBuff(
    'm2_fire_resIgn_',
    ownBuff.combat.direct_resIgn_.fire.add(
      cmpGE(char.mindscape, 2, moltenEdge.ifOn(percent(dm.m2.fire_resIgn_)))
    )
  ),
  registerBuff(
    'm4_hp_',
    ownBuff.combat.hp_.add(cmpGE(char.mindscape, 4, percent(dm.m4.hp_)))
  ),
  registerBuff(
    'm6_fire_dmg_',
    ownBuff.combat.dmg_.fire.add(
      cmpGE(
        char.mindscape,
        6,
        prod(assistFollowUpHitsEnemy, percent(dm.m6.fire_dmg_))
      )
    )
  )
)
export default sheet
