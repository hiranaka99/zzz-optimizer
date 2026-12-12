import { cmpGE, type NumNode, subscript } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import { ifWindswept } from '../../common/anomaly'
import { isStunned } from '../../common/enemy'
import {
  allBoolConditionals,
  allNumConditionals,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Pyrois'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]
const baseTag = getBaseTag(data_gen)

const { char } = own

const { mirage, sunflare, contamination } = allBoolConditionals(key)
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
