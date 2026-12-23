import {
  cmpEq,
  cmpGE,
  constant,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Claret'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  target,
  team,
  teamBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Claret'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { crimsonInscription, lacerationTriggered, perfectDodge, remnantEdge } =
  allBoolConditionals(key)

const core_basic_dmg_ = ownBuff.combat.dmg_.addWithDmgType(
  'basic',
  perfectDodge.ifOn(percent(dm.core.dmg_))
)
const m4_basic_dmg_ = ownBuff.combat.dmg_.addWithDmgType(
  'basic',
  cmpGE(char.mindscape, 4, percent(dm.m4.dmg_))
)
const m4_chain_dmg_ = ownBuff.combat.dmg_.addWithDmgType(
  'chain',
  cmpGE(char.mindscape, 4, percent(dm.m4.dmg_))
)
const m4_ult_dmg_ = ownBuff.combat.dmg_.addWithDmgType(
  'ult',
  cmpGE(char.mindscape, 4, percent(dm.m4.dmg_))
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
      'BasicAttackBloodbloomOathStarforging',
      2,
      { ...baseTag, damageType1: 'basic', skillType1: 'basicSkill' },
      'def',
      undefined,
      ...core_basic_dmg_,
      ...m4_basic_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackBloodbloomOathStarforging',
      3,
      { ...baseTag, damageType1: 'basic', skillType1: 'basicSkill' },
      'def',
      undefined,
      ...core_basic_dmg_,
      ...m4_basic_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackBloodbloomOathSubduingAxe',
      0,
      { ...baseTag, damageType1: 'basic', skillType1: 'basicSkill' },
      'def',
      undefined,
      ...core_basic_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackBloodbloomOathCleavingGoldAndIron',
      2,
      {
        ...baseTag,
        damageType1: 'maim',
        skillType1: 'specialSkill',
      },
      'def'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'ChainAttackBloodbloomOathResonantBloodPact',
      0,
      { ...baseTag, damageType1: 'chain', skillType1: 'chainSkill' },
      'def',
      undefined,
      ...m4_chain_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'UltimateBloodbloomOathTrialAfterTrial',
      0,
      { ...baseTag, damageType1: 'ult', skillType1: 'chainSkill' },
      'def',
      undefined,
      ...m4_ult_dmg_
    )
  ),

  // Buffs
  registerBuff(
    'core_initial_crit_',
    ownBuff.initial.crit_.add(
      prod(own.initial.crit_dmg_, constant(100), percent(dm.core.initial_crit_))
    )
  ),
  registerBuff(
    'core_crit_',
    ownBuff.combat.crit_.add(
      crimsonInscription.ifOn(percent(subscript(char.core, dm.core.crit_)))
    )
  ),
  registerBuff(
    'core_gashBuildup_',
    ownBuff.combat.gashBuildup_.add(
      crimsonInscription.ifOn(
        percent(subscript(char.core, dm.core.gashBuildup_))
      )
    )
  ),
  registerBuff('core_basic_dmg_', core_basic_dmg_, undefined, false, false),
  // "all Armorer Agents in the squad enter Remnant Edge". The game checks the
  // specialty of each squad member, not only of Claret:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1611.json#L2103
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Claret_MathSkill.json#L100-L158
  registerBuff(
    'ability_laceration_dmg_',
    teamBuff.combat.laceration_dmg_.add(
      cmpGE(
        sum(
          team.common.count.withSpecialty('stun'),
          team.common.count.withSpecialty('armorer'),
          team.common.count.electric
        ),
        3,
        remnantEdge.ifOn(
          cmpEq(
            target.char.specialty,
            'armorer',
            percent(dm.ability.laceration_dmg_)
          )
        )
      )
    ),
    undefined,
    true
  ),
  registerBuff(
    'm1_gashBuildup_',
    ownBuff.combat.gashBuildup_.add(
      cmpGE(
        char.mindscape,
        1,
        lacerationTriggered.ifOn(percent(dm.m1.gashBuildup_))
      )
    )
  ),
  registerBuff(
    'm1_maim_mult_',
    ownBuff.dmg.mv_mult_.addWithDmgType(
      'maim',
      cmpGE(char.mindscape, 1, percent(dm.m1.maim_mult_))
    )
  ),
  // The game ignores Electric RES in `OnHitOther`, which only covers direct
  // hits (#378):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Claret_Talent_02.json#L34-L62
  registerBuff(
    'm2_electric_resIgn_',
    ownBuff.combat.direct_resIgn_.electric.add(
      cmpGE(
        char.mindscape,
        2,
        crimsonInscription.ifOn(percent(dm.m2.electric_resIgn_))
      )
    )
  ),
  registerBuff('m4_basic_dmg_', m4_basic_dmg_, undefined, false, false),
  registerBuff('m4_chain_dmg_', m4_chain_dmg_, undefined, false, false),
  registerBuff('m4_ult_dmg_', m4_ult_dmg_, undefined, false, false)
)
export default sheet
