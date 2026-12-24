import {
  cmpGE,
  max,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Lighter'
import {
  allBoolConditionals,
  allNumConditionals,
  customDmg,
  enemyDebuff,
  hitDmgMult,
  hitDmgPart,
  notOwnBuff,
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
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Lighter'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { morale_burst_hit, collapse } = allBoolConditionals(key)
const { morale_consumed } = allNumConditionals(key, true, 0, dm.core.max_morale)
const { elation } = allNumConditionals(key, true, 0, dm.ability.stacks)

const ability_ice_fire_dmg_check = cmpGE(
  sum(
    team.common.count.withSpecialty('attack'),
    team.common.count.withFaction('SonsOfCalydon')
  ),
  2,
  prod(
    elation,
    // The cap applies to each stack, not to the total:
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LighterAbility/Lighter_MathSkill.json#L56-L205
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L6141-L6148
    min(
      percent(dm.ability.max_ice_fire_dmg_ / dm.ability.stacks),
      sum(
        percent(dm.ability.ice_fire_dmg_),
        prod(
          max(0, sum(own.final.impact, -dm.ability.impact_threshold)),
          percent(1 / dm.ability.impact_step),
          percent(dm.ability.extra_ice_fire_dmg_)
        )
      )
    ),
    // Mindscape 2 scales both the value and the cap of each stack
    cmpGE(char.mindscape, 2, percent(dm.m2.ability_buff_inc_), percent(1))
  )
)
const m1_finishing_move_dmg_ = ownBuff.combat.common_dmg_.add(
  cmpGE(char.mindscape, 1, percent(dm.m1.final_hit_dmg_))
)

const m6BlazingImpactMult = hitDmgMult(
  sum(
    hitDmgPart('base', dm.m6.dmg),
    min(
      hitDmgPart('cap', dm.m6.max_dmg_mult_inc_),
      max(
        0,
        prod(
          sum(
            own.final.impact,
            prod(-1, hitDmgPart('impactThreshold', dm.m6.impact_threshold))
          ),
          hitDmgPart('perImpact', dm.m6.dmg_mult_inc_)
        )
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
    // Basic 1-3 hits are physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackLFormThunderingFist',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackLFormThunderingFist',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackLFormThunderingFist',
      2,
      { damageType1: 'basic' },
      'atk'
    ),
    // Dash Attack Charging Slam is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackChargingSlam',
      0,
      {
        damageType1: 'dash',
      },
      'atk'
    ),
    // Per-hit buffs
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackLFormThunderingFist',
      15,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      m1_finishing_move_dmg_
    )
  ),

  ...customDmg(
    'm6_blazing_impact_dmg',
    { ...baseTag, damageType1: 'elemental' },
    ...mindscapeGate(6, prod(own.final.atk, m6BlazingImpactMult))
  ),

  // Buffs
  registerBuff(
    'core_impact_',
    ownBuff.combat.impact_.add(
      min(
        prod(
          morale_consumed,
          percent(1 / dm.core.morale_consumed),
          percent(subscript(char.core, dm.core.impact_))
        ),
        percent(subscript(char.core, dm.core.max_impact_))
      )
    )
  ),
  registerBuff(
    'core_ice_resRed_',
    enemyDebuff.common.resRed_.ice.add(
      morale_burst_hit.ifOn(dm.core.ice_fire_resRed_)
    )
  ),
  registerBuff(
    'core_fire_resRed_',
    enemyDebuff.common.resRed_.fire.add(
      morale_burst_hit.ifOn(dm.core.ice_fire_resRed_)
    )
  ),
  registerBuff(
    'ability_ice_dmg_',
    teamBuff.combat.dmg_.ice.add(ability_ice_fire_dmg_check)
  ),
  registerBuff(
    'ability_fire_dmg_',
    teamBuff.combat.dmg_.fire.add(ability_ice_fire_dmg_check)
  ),
  // Added to the Core Passive debuff, not Collapse as the skill text reads:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LighterAbility/Lighter_Talent_01.json#L7-L37
  registerBuff(
    'm1_ice_resRed_',
    enemyDebuff.common.resRed_.ice.add(
      cmpGE(char.mindscape, 1, morale_burst_hit.ifOn(dm.m1.ice_fire_resRed_))
    )
  ),
  registerBuff(
    'm1_fire_resRed_',
    enemyDebuff.common.resRed_.fire.add(
      cmpGE(char.mindscape, 1, morale_burst_hit.ifOn(dm.m1.ice_fire_resRed_))
    )
  ),
  registerBuff(
    'm1_finishing_move_dmg_',
    m1_finishing_move_dmg_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'm2_stun_',
    enemyDebuff.common.stun_.add(
      cmpGE(char.mindscape, 2, collapse.ifOn(percent(dm.m2.stun_)))
    )
  ),
  // Energy Regen, not Energy Generation Rate. ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1161.json#L2078
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/LighterAbility/Lighter_Talent_03.json#L127
  registerBuff(
    'm4_enerRegen_',
    notOwnBuff.combat.enerRegen_.add(
      cmpGE(char.mindscape, 4, percent(dm.m4.enerRegen_))
    )
  )
)
export default sheet
