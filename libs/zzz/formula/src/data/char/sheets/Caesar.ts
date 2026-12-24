import { cmpGE, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Caesar'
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
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Caesar'

const { char } = own

const {
  stance_switch,
  enemy_shielded,
  radiant_aegis,
  can_defensive_assist,
  ability_debuff,
  exSpecial_assistFollowup_used,
} = allBoolConditionals(key)

const m6_exSpecial_assistFollowup_crit_ = ownBuff.combat.crit_.add(
  cmpGE(char.mindscape, 6, percent(1))
)
const m6_dmg_ = ownBuff.combat.common_dmg_.add(
  cmpGE(
    char.mindscape,
    6,
    sum(percent(dm.m6.dmg_), percent(dm.m6.primaryTarget_dmg_))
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
    // Per-hit buffs
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackOverpoweredShieldBash',
      0,
      { damageType1: 'exSpecial' },
      'atk',
      undefined,
      m6_exSpecial_assistFollowup_crit_,
      m6_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'AssistFollowUpAidingBlade',
      0,
      { damageType1: 'assistFollowUp' },
      'atk',
      undefined,
      m6_exSpecial_assistFollowup_crit_,
      m6_dmg_
    )
  ),

  customShield(
    'core_shield',
    sum(
      prod(own.initial.impact, percent(subscript(char.core, dm.core.shield_))),
      subscript(char.core, dm.core.shield)
    )
  ),

  // Buffs
  registerBuff(
    'stance_switch_impact_',
    ownBuff.combat.impact_.add(
      stance_switch.ifOn(sum(percent(0.08), prod(char.special, percent(0.01))))
    )
  ),
  registerBuff(
    'ult_dazeInc_',
    ownBuff.combat.dazeInc_.addWithDmgType(
      'ult',
      enemy_shielded.ifOn(sum(percent(0.4), prod(char.chain, percent(0.05))))
    )
  ),
  registerBuff(
    'core_atk',
    teamBuff.combat.atk.add(
      radiant_aegis.ifOn(
        prod(
          subscript(char.core, dm.core.atk),
          cmpGE(
            char.mindscape,
            2,
            radiant_aegis.ifOn(percent(dm.m2.atk_increase_), percent(1)),
            percent(1)
          )
        )
      )
    )
  ),
  registerBuff(
    'ability_common_dmg_',
    // A debuff on the enemy, but the game adds it to the DMG Bonus of each hit:
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/CaesarAbility/Caesar_MathSkill.json#L169-L187
    teamBuff.combat.common_dmg_.add(
      cmpGE(
        sum(
          can_defensive_assist.ifOn(1, 0),
          team.common.count.withFaction('SonsOfCalydon')
        ),
        2,
        ability_debuff.ifOn(dm.ability.dmg_)
      )
    )
  ),
  registerBuff(
    'm1_resRed_',
    enemyDebuff.common.resRed_.add(
      cmpGE(char.mindscape, 1, radiant_aegis.ifOn(dm.m1.attrRes_))
    )
  ),
  // Energy Generation Rate, not Energy Regen. ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1071.json#L1969
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/CaesarAbility/Caesar_UniqueSkill.json#L676
  registerBuff(
    'm2_enerGenRate_',
    ownBuff.combat.enerGenRate_.add(
      cmpGE(char.mindscape, 2, radiant_aegis.ifOn(dm.m2.enerGenRate_))
    )
  ),
  registerBuff(
    'm6_exSpecial_assistFollowup_crit_',
    m6_exSpecial_assistFollowup_crit_,
    undefined,
    undefined,
    false
  ),
  registerBuff('m6_dmg_', m6_dmg_, undefined, undefined, false),
  registerBuff(
    'm6_crit_',
    ownBuff.combat.crit_.add(
      cmpGE(char.mindscape, 6, exSpecial_assistFollowup_used.ifOn(dm.m6.crit_))
    )
  ),
  registerBuff(
    'm6_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      cmpGE(
        char.mindscape,
        6,
        exSpecial_assistFollowup_used.ifOn(dm.m6.crit_dmg_)
      )
    )
  )
)
export default sheet
