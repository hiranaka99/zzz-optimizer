import { cmpGE, min, prod, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  allListConditionals,
  allNumConditionals,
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

// TODO: Add conditionals
const { boolConditional, contamination, tempered, successfulBlock } =
  allBoolConditionals(key)
const { listConditional } = allListConditionals(key, ['val1', 'val2'])
const { numConditional } = allNumConditionals(key, true, 0, 2)

const tempered_dmg_ = ownBuff.combat.common_dmg_.add(
  tempered.ifOn(percent(dm.tempered.dmg_))
)
const successfulBlock_dazeInc_ = ownBuff.combat.dazeInc_.add(
  successfulBlock.ifOn(percent(dm.successfulBlock.dazeInc_))
)
const stages = [
  'BasicAttackConvergingSpear1stStage',
  'BasicAttackConvergingSpear2ndStage',
  'BasicAttackConvergingSpear3rdStage',
] as const

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    ...stages.map((stage) =>
      dmgDazeAndAnomOverride(
        dm,
        'basic',
        stage,
        0,
        { ...getBaseTag(data_gen), damageType1: 'basic' },
        'atk',
        undefined,
        tempered_dmg_,
        successfulBlock_dazeInc_
      )
    )
  ),

  // Buffs
  // Only list the bonuses here. The selected stage applies each once.
  registerBuff('tempered_dmg_', tempered_dmg_, undefined, undefined, false),
  registerBuff(
    'successfulBlock_dazeInc_',
    successfulBlock_dazeInc_,
    undefined,
    undefined,
    false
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
  registerBuff(
    'm6_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 6, boolConditional.ifOn(1))
    )
  ),
  registerBuff(
    'team_dmg_',
    teamBuff.combat.common_dmg_.add(listConditional.map({ val1: 1, val2: 2 }))
  ),
  registerBuff('enemy_defRed_', enemyDebuff.common.defRed_.add(numConditional))
)
export default sheet
