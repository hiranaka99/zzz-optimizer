import {
  cmpGE,
  type NumNode,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats } from '@genshin-optimizer/zzz/stats'
import dm from '@genshin-optimizer/zzz/stats/char/Pyrois'
import { ifWindswept } from '../../common/anomaly'
import { isStunned } from '../../common/enemy'
import {
  allBoolConditionals,
  allNumConditionals,
  customShield,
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

const key: CharacterKey = 'Pyrois'
const data_gen = allStats.char[key]
const baseTag = getBaseTag(data_gen)

const { char } = own

const { mirage, sunflare, contamination, sunsHaloShield } =
  allBoolConditionals(key)
// Stacks available just before the hit. Each eligible hit spends one stack.
const { radiantEdgeStacks } = allNumConditionals(
  key,
  true,
  0,
  dm.m6.maxRadiantEdge
)
const m6_radiantEdge_addlMult_ = ownBuff.combat.addlMult_.add(
  cmpGE(
    char.mindscape,
    6,
    cmpGE(
      radiantEdgeStacks,
      dm.m6.radiantEdgeCost,
      percent(dm.m6.radiantEdge_addlMult_)
    )
  )
)
// At M6, Unbound Swordstorm forces Contamination on a Windswept enemy.
const ifContaminated = (bonus: NumNode) =>
  contamination.ifOn(bonus, cmpGE(char.mindscape, 6, ifWindswept(bonus)))
const core_contamination_addlMult_ = ownBuff.combat.addlMult_.add(
  ifContaminated(percent(subscript(char.core, dm.core.contamination_addlMult_)))
)
const m6_contamination_addlMult_ = ownBuff.combat.addlMult_.add(
  cmpGE(
    char.mindscape,
    6,
    ifContaminated(percent(dm.m6.contamination_addlMult_))
  )
)

const core_totalize_addlMult_ = ownBuff.combat.addlMult_.add(
  isStunned.ifOn(percent(subscript(char.core, dm.core.totalize_addlMult_)))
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
      'BasicAttackCelestialLight',
      3,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      m6_radiantEdge_addlMult_
    ),
    // The downward slash and heavy hit share one Unbound Swordstorm entry.
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'UltimateUnboundSwordstorm',
      0,
      { ...baseTag, damageType1: 'ult' },
      'atk',
      undefined,
      m6_radiantEdge_addlMult_,
      core_contamination_addlMult_,
      m6_contamination_addlMult_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'UltimateEternalImprisonment',
      0,
      { ...baseTag, damageType1: 'ult' },
      'atk',
      undefined,
      core_totalize_addlMult_
    )
  ),

  ...customShield(
    'm4_shield',
    cmpGE(char.mindscape, 4, prod(own.final.hp, percent(dm.m4.shield_)))
  ),

  // Core Passive
  registerBuff(
    'core_mirage_ult_crit_dmg_',
    ownBuff.combat.crit_dmg_.addWithDmgType(
      'ult',
      mirage.ifOn(
        isStunned.ifOn(
          percent(subscript(char.core, dm.core.mirage_ult_crit_dmg_))
        )
      )
    )
  ),
  registerBuff(
    'core_sunflare_enerRegen_',
    ownBuff.combat.enerRegen_.add(
      sunflare.ifOn(percent(subscript(char.core, dm.core.sunflare_enerRegen_)))
    )
  ),
  registerBuff(
    'core_sunflare_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      sunflare.ifOn(percent(subscript(char.core, dm.core.sunflare_common_dmg_)))
    )
  ),

  // Additional Ability and Mindscapes
  registerBuff(
    'ability_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      cmpGE(
        sum(
          team.common.count.withSpecialty('stun'),
          team.common.count.withSpecialty('support')
        ),
        1,
        percent(dm.ability.crit_dmg_)
      )
    )
  ),

  registerBuff(
    'm1_crit_',
    ownBuff.combat.crit_.add(cmpGE(char.mindscape, 1, percent(dm.m1.crit_)))
  ),

  registerBuff(
    'm4_dazeInc_',
    ownBuff.combat.dazeInc_.add(
      cmpGE(char.mindscape, 4, sunsHaloShield.ifOn(percent(dm.m4.dazeInc_)))
    )
  ),

  // The overrides apply the buffs to their hits. Only list them here.
  registerBuff(
    'core_contamination_addlMult_',
    core_contamination_addlMult_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'core_totalize_addlMult_',
    core_totalize_addlMult_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'm6_radiantEdge_addlMult_',
    m6_radiantEdge_addlMult_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'm6_contamination_addlMult_',
    m6_contamination_addlMult_,
    undefined,
    undefined,
    false
  )
)
export default sheet
