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
const { boolConditional, contamination, overflow } = allBoolConditionals(key)
const { listConditional } = allListConditionals(key, ['val1', 'val2'])
const { numConditional } = allNumConditionals(key, true, 0, 2)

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
        m1_overflow_addlMult_,
        bonus
      )
    )
  ),

  // Buffs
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
  ...stages.map(({ name, bonus }) =>
    registerBuff(
      name,
      bonus,
      cmpGE(char.mindscape, 6, 'infer', ''),
      undefined,
      false
    )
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
