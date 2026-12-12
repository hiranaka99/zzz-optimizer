import {
  cmpGE,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import { isStunned } from '../../common/enemy'
import {
  allBoolConditionals,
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

const {
  aerialPatrolSpear,
  skyKnight,
  contamination,
  overflow,
  tempered,
  successfulBlock,
} = allBoolConditionals(key)

const tempered_dmg_ = ownBuff.combat.common_dmg_.add(
  tempered.ifOn(percent(dm.tempered.dmg_))
)
const successfulBlock_dazeInc_ = ownBuff.combat.dazeInc_.add(
  successfulBlock.ifOn(percent(dm.successfulBlock.dazeInc_))
)
const m1_overflow_addlMult_ = ownBuff.combat.addlMult_.add(
  cmpGE(char.mindscape, 1, overflow.ifOn(percent(dm.m1.overflow_addlMult_)))
)
// Each stage has one total. Both final-hit additions use that same Ice Basic hit.
const stages = (
  [
    ['BasicAttackConvergingSpear1stStage', 'stage1_addlMult_'],
    ['BasicAttackConvergingSpear2ndStage', 'stage2_addlMult_'],
    ['BasicAttackConvergingSpear3rdStage', 'stage3_addlMult_'],
  ] as const
).map(([stage, coefficient]) => ({
  stage,
  name: `m6_${coefficient}`,
  bonus: ownBuff.combat.addlMult_.add(
    cmpGE(char.mindscape, 6, percent(dm.m6[coefficient]))
  ),
}))

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    ...stages.map(({ stage, bonus }) =>
      dmgDazeAndAnomOverride(
        dm,
        'basic',
        stage,
        0,
        { ...getBaseTag(data_gen), damageType1: 'basic' },
        'atk',
        undefined,
        tempered_dmg_,
        successfulBlock_dazeInc_,
        m1_overflow_addlMult_,
        bonus
      )
    )
  ),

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
  registerBuff(
    'm1_overflow_addlMult_',
    m1_overflow_addlMult_,
    cmpGE(char.mindscape, 1, 'infer', ''),
    undefined,
    false
  ),
  registerBuff(
    'm4_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 4, skyKnight.ifOn(percent(dm.m4.common_dmg_)))
    )
  ),
  ...stages.map(({ name, bonus }) =>
    registerBuff(
      name,
      bonus,
      cmpGE(char.mindscape, 6, 'infer', ''),
      undefined,
      false
    )
  )
)
export default sheet
