import {
  cmpGE,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey, SkillKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import { isStunned } from '../../common/enemy'
import {
  allBoolConditionals,
  type DamageType,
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
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Sigrid'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]
const { char } = own
const qualifyingTeammates = sum(
  team.common.count.withSpecialty('support'),
  team.common.count.withSpecialty('stun')
)

const { aerialPatrolSpear, skyKnight, contamination } = allBoolConditionals(key)

// 3.4 HakushinData c89ce79, character/1591.json:1605,1631. M2 applies to
// Unbridled Spear attacks and all three Converging Spear stages.
const m2_pen_ = ownBuff.combat.pen_.add(
  cmpGE(char.mindscape, 2, percent(dm.m2.pen_))
)
function spear<S extends SkillKey>(
  skill: S,
  ability: keyof (typeof dm)[S],
  damageType1: DamageType,
  hit = 0
) {
  return dmgDazeAndAnomOverride(
    dm,
    skill,
    ability,
    hit,
    { ...getBaseTag(data_gen), damageType1 },
    'atk',
    undefined,
    m2_pen_
  )
}

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // 3.4 HakushinData c89ce79, character/1591.json:687–689
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackWindchase',
      0,
      { attribute: 'physical', damageType1: 'dash' },
      'atk'
    ),
    spear('basic', 'BasicAttackFrostTippedSpear', 'basic', 3),
    spear('dodge', 'DodgeCounterCounterthrust', 'dodgeCounter'),
    spear('special', 'EXSpecialAttackScatteredJade', 'exSpecial'),
    spear('special', 'EXSpecialAttackShatteredJade', 'exSpecial'),
    spear('assist', 'AssistFollowUpDevouringFrost', 'assistFollowUp'),
    spear('chain', 'ChainAttackEncroachingIce', 'chain'),
    spear('chain', 'UltimateFrozenHeavens', 'ult'),
    spear('basic', 'BasicAttackConvergingSpear1stStage', 'basic'),
    spear('basic', 'BasicAttackConvergingSpear2ndStage', 'basic'),
    spear('basic', 'BasicAttackConvergingSpear3rdStage', 'basic')
  ),

  registerBuff(
    'core_stunned_mult_',
    ownBuff.dmg.stunned_mult_.add(
      aerialPatrolSpear.ifOn(isStunned.ifOn(percent(dm.core.stunned_mult_)))
    )
  ),
  registerBuff(
    'core_crit_',
    ownBuff.combat.crit_.add(
      skyKnight.ifOn(percent(subscript(char.core, dm.core.crit_)))
    )
  ),
  registerBuff(
    'ability_atk',
    ownBuff.combat.atk.add(
      cmpGE(
        qualifyingTeammates,
        1,
        min(
          dm.additional.maxAtk,
          sum(dm.additional.atk, prod(char.lvl, dm.additional.atkPerLevel))
        )
      )
    )
  ),
  registerBuff(
    'ability_contamination_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(
        qualifyingTeammates,
        1,
        contamination.ifOn(percent(dm.additional.contamination_common_dmg_))
      )
    )
  ),
  registerBuff(
    'm1_atk_',
    ownBuff.combat.atk_.add(cmpGE(char.mindscape, 1, percent(dm.m1.atk_)))
  ),
  registerBuff('m2_pen_', m2_pen_, undefined, false, false),
  registerBuff(
    'm4_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 4, skyKnight.ifOn(percent(dm.m4.common_dmg_)))
    )
  )
)
export default sheet
