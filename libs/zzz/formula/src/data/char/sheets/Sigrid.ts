import {
  cmpGE,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey, SkillKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Sigrid'
import {
  allBoolConditionals,
  type DamageType,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  type TagMapNodeEntries,
  team,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  listHitBonus,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Sigrid'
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

// 3.4 HakushinData c89ce79, character/1591.json:1605,1631. M2 applies to
// Unbridled Spear attacks and all three Converging Spear stages.
const m2_pen_ = ownBuff.combat.pen_.add(
  cmpGE(char.mindscape, 2, percent(dm.m2.pen_))
)
function hitWithM2Pen<S extends SkillKey>(
  skill: S,
  ability: keyof (typeof dm)[S],
  damageType1: DamageType,
  hit = 0,
  ...extra: TagMapNodeEntries
) {
  return dmgDazeAndAnomOverride(
    dm,
    skill,
    ability,
    hit,
    { ...getBaseTag(data_gen), damageType1 },
    'atk',
    undefined,
    m2_pen_,
    ...extra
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
    hitWithM2Pen('basic', 'BasicAttackFrostTippedSpear', 'basic', 3),
    hitWithM2Pen('dodge', 'DodgeCounterCounterthrust', 'dodgeCounter'),
    hitWithM2Pen('special', 'EXSpecialAttackScatteredJade', 'exSpecial'),
    hitWithM2Pen('special', 'EXSpecialAttackShatteredJade', 'exSpecial'),
    hitWithM2Pen('assist', 'AssistFollowUpDevouringFrost', 'assistFollowUp'),
    hitWithM2Pen('chain', 'ChainAttackEncroachingIce', 'chain'),
    hitWithM2Pen('chain', 'UltimateFrozenHeavens', 'ult'),
    ...stages.map(({ stage, bonus }) =>
      hitWithM2Pen(
        'basic',
        stage,
        'basic',
        0,
        tempered_dmg_,
        successfulBlock_dazeInc_,
        m1_overflow_addlMult_,
        bonus
      )
    )
  ),

  listHitBonus('tempered_dmg_', tempered_dmg_),
  listHitBonus('successfulBlock_dazeInc_', successfulBlock_dazeInc_),
  // "When Sigrid hits a Stunned enemy while in Aerial Patrol Spear" is in
  // `OnHitOther` only. That this leaves out Anomaly damage is inferred from how
  // the kits use the hooks, see libs/zzz/docs/res-and-def-ignore.md.
  // `direct_stun_` needs a Stunned enemy.
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1591.json#L1605
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Sigrid_UniqueSkill.json#L2696-L2719
  registerBuff(
    'core_stunned_mult_',
    ownBuff.combat.direct_stun_.add(
      aerialPatrolSpear.ifOn(percent(dm.core.stunned_mult_))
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
  listHitBonus('m1_overflow_addlMult_', m1_overflow_addlMult_, 1),
  listHitBonus('m2_pen_', m2_pen_),
  registerBuff(
    'm4_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 4, skyKnight.ifOn(percent(dm.m4.common_dmg_)))
    )
  ),
  ...stages.map(({ name, bonus }) => listHitBonus(name, bonus, 6))
)
export default sheet
