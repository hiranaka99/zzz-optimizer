import { cmpGE, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/StarlightBilly'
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
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  listHitBonus,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'StarlightBilly'

const { char } = own
const baseTag = getBaseTag(data_gen)

const { driveSuppression, exSpecialHit, turbocharged } =
  allBoolConditionals(key)
const { starlight } = allNumConditionals(
  key,
  true,
  0,
  dm.ability.starlight_maxStacks
)
const { m4Stacks } = allNumConditionals(key, true, 0, dm.m4.maxStacks)
const { brilliantStarlight } = allNumConditionals(
  key,
  true,
  0,
  dm.m6.brilliantStarlight_maxConsumed
)

// "When another character in your squad is a Stun, Defense, or Support
// character". Starlight - Billy is a Rupture Agent, so he never counts.
const starlight_dmg_ = cmpGE(
  sum(
    team.common.count.withSpecialty('stun'),
    team.common.count.withSpecialty('defense'),
    team.common.count.withSpecialty('support')
  ),
  1,
  prod(starlight, percent(dm.ability.starlight_dmg_))
)
// The game adds it to the DMG Bonus of the Chain Attack, Ultimate and EX
// Special Attack tags, and of the Full-Throttle Starlight hits
// (`SPBilly_Attack_Branch_01`), which are a Basic Attack.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/SPBilly_MathSkill.json#L33-L90
const ability_fullThrottle_dmg_ = ownBuff.combat.common_dmg_.add(starlight_dmg_)

// Limited to the hits of Full-Throttle Starlight (`SPBilly_Attack_Branch_01`),
// the Ultimate (`SPBilly_SwitchIn_Attack_Ex`) and Cool Wheelie
// (`SPBilly_Attack_Special_01_GPSuccess`), and Turbocharged to Cool Wheelie.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/SPBilly_Talent_02.json#L78-L190
const m2_dmg_ = ownBuff.combat.common_dmg_.add(
  cmpGE(char.mindscape, 2, percent(dm.m2.dmg_))
)
const m2_turbocharged_crit_dmg_ = ownBuff.combat.crit_dmg_.add(
  cmpGE(
    char.mindscape,
    2,
    turbocharged.ifOn(percent(dm.m2.turbocharged_crit_dmg_))
  )
)

// The separate Sheer DMG bonus (`Actor_AddedSkipDefDamageRatio`), not a DMG
// Bonus. Limited to the hits of Full-Throttle Starlight and the Ultimate.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/SPBilly_Talent_04.json#L246-L281
const m6_sheer_dmg_ = ownBuff.combat.sheer_dmg_.add(
  cmpGE(char.mindscape, 6, percent(dm.m6.sheer_dmg_))
)
// Each consumed stack adds 100% of in-combat Sheer Force
// (`property(SkipDefAttack_Battle)`) to the final hit of the same two skills.
// Each skill is one combined hit here, so it joins that hit's DMG Multiplier
// once: Base DMG = Sheer Force × (DMG Multiplier + stacks × 100%).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/SPBilly_Talent_04.json#L66-L73
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/SPBilly_Talent_04.json#L284-L303
const m6_brilliantStarlight_addlMult_ = ownBuff.combat.addlMult_.add(
  cmpGE(
    char.mindscape,
    6,
    prod(brilliantStarlight, percent(dm.m6.brilliantStarlight_addlMult_))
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
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFullThrottleStarlight',
      0,
      { ...baseTag, damageType1: 'basic' },
      'sheerForce',
      undefined,
      ability_fullThrottle_dmg_,
      m2_dmg_,
      m6_sheer_dmg_,
      m6_brilliantStarlight_addlMult_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackCoolWheelie',
      0,
      { ...baseTag, damageType1: 'exSpecial' },
      'sheerForce',
      undefined,
      m2_dmg_,
      m2_turbocharged_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'UltimateStarlightKnightFlyingKick',
      0,
      { ...baseTag, damageType1: 'ult' },
      'sheerForce',
      undefined,
      m2_dmg_,
      m6_sheer_dmg_,
      m6_brilliantStarlight_addlMult_
    )
  ),

  // Buffs
  registerBuff(
    'core_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      driveSuppression.ifOn(percent(subscript(char.core, dm.core.crit_dmg_)))
    )
  ),
  registerBuff(
    'ability_chain_dmg_',
    ownBuff.combat.dmg_.addWithDmgType('chain', starlight_dmg_)
  ),
  registerBuff(
    'ability_ult_dmg_',
    ownBuff.combat.dmg_.addWithDmgType('ult', starlight_dmg_)
  ),
  registerBuff(
    'ability_exSpecial_dmg_',
    ownBuff.combat.dmg_.addWithDmgType('exSpecial', starlight_dmg_)
  ),
  // The hit overrides apply this bonus and M2's. Only list them here.
  listHitBonus('ability_fullThrottle_dmg_', ability_fullThrottle_dmg_),
  // Any EX Special Attack hit starts it. The game then ignores Physical RES in
  // `OnHitOther`, with no filter on the hit: all of his direct hits, and no
  // Anomaly damage (#378).
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/SPBilly_Talent_01.json#L34-L47
  registerBuff(
    'm1_physical_resIgn_',
    ownBuff.combat.direct_resIgn_.physical.add(
      cmpGE(
        char.mindscape,
        1,
        exSpecialHit.ifOn(percent(dm.m1.physical_resIgn_))
      )
    )
  ),
  listHitBonus('m2_dmg_', m2_dmg_, 2),
  listHitBonus('m2_turbocharged_crit_dmg_', m2_turbocharged_crit_dmg_, 2),
  registerBuff(
    'm4_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      cmpGE(char.mindscape, 4, prod(m4Stacks, percent(dm.m4.crit_dmg_)))
    )
  ),
  listHitBonus('m6_sheer_dmg_', m6_sheer_dmg_, 6),
  listHitBonus(
    'm6_brilliantStarlight_addlMult_',
    m6_brilliantStarlight_addlMult_,
    6
  )
)
export default sheet
