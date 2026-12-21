import {
  cmpGE,
  max,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/NangongYu'
import {
  allBoolConditionals,
  enemyDebuff,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  type TagMapNodeEntries,
  teamBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  listHitBonus,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'NangongYu'
const { char } = own

// --- Core Passive: Prodigious Idol ---

/** Adorable Explosive Impact or the EX Special Attack hit an enemy */
const { coreBuff } = allBoolConditionals(key)

// Reads out-of-combat Anomaly Mastery (`property(ElementAbnormalPower)`, not
// `ElementAbnormalPower_Battle`), with no rounding and no cap.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/NangongYu_UniqueSkill.json#L145-L170
const core_impact = prod(
  max(0, sum(own.initial.anomMas, -dm.core.anomMas_threshold)),
  dm.core.impact_per_anomMas
)

const core: TagMapNodeEntries[] = [
  registerBuff(
    'core_anomProf',
    ownBuff.combat.anomProf.add(subscript(char.core, dm.core.anomProf))
  ),
  registerBuff('core_impact', ownBuff.combat.impact.add(core_impact)),
  // Buildup and Daze are in a self-only modifier, DMG in a squad one.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/NangongYu_UniqueSkill.json#L376-L400
  registerBuff(
    'core_anomBuildup_',
    ownBuff.combat.anomBuildup_.add(
      coreBuff.ifOn(percent(subscript(char.core, dm.core.anomBuildup_)))
    )
  ),
  registerBuff(
    'core_dazeInc_',
    ownBuff.combat.dazeInc_.add(
      coreBuff.ifOn(percent(subscript(char.core, dm.core.dazeInc_)))
    )
  ),
  registerBuff(
    'core_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      coreBuff.ifOn(percent(subscript(char.core, dm.core.common_dmg_)))
    )
  ),
]

// --- Additional Ability: Angel Captain (#418) ---

const ability: TagMapNodeEntries[] = []

// --- Ultimate: Meteor Shower (#417) ---

const ultimate: TagMapNodeEntries[] = []

// --- Mindscapes and precise charging (#416) ---

const {
  preciseCharging,
  /** Adorable Explosive Impact or the EX Special Attack hit in the last 40s */
  m1Debuff,
} = allBoolConditionals(key)

// Only in the skill text, so not in the generated data. ZZZ 3.4, HakushinData
// c89ce79:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1511.json#L278
const preciseCharging_dazeInc = 0.2

// The game adds precise charging, the Core Passive buff and Mindscape 6 to the
// same Daze bonus (`Actor_AddedBreakStunRatio`).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/NangongYu_NormalAttack.json#L1129-L1153
const preciseCharging_dazeInc_ = ownBuff.combat.dazeInc_.add(
  preciseCharging.ifOn(percent(preciseCharging_dazeInc))
)

// Limited to the Adorable Explosive Impact hits.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/NangongYu_Talent_03.json#L14-L40
const m4_anomBuildup_ = ownBuff.combat.anomBuildup_.add(
  cmpGE(char.mindscape, 4, percent(dm.m4.anomBuildup_))
)

/** All Adorable Explosive Impact hits, the coordinated third hit last */
const impactHits = dm.basic.BasicAttackAdorableExplosiveImpact.map((_, hit) =>
  dmgDazeAndAnomOverride(
    dm,
    'basic',
    'BasicAttackAdorableExplosiveImpact',
    hit,
    { ...getBaseTag(data_gen), damageType1: 'basic' },
    'atk',
    undefined,
    preciseCharging_dazeInc_,
    m4_anomBuildup_
  )
)

const mindscapes: TagMapNodeEntries[] = [
  // The hit overrides apply this bonus and `m4_anomBuildup_`. Only list them here.
  listHitBonus('preciseCharging_dazeInc_', preciseCharging_dazeInc_),
  // Triggered by the same hits as the Core Passive buff, but a separate
  // modifier with a longer duration.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/NangongYu_Talent_01.json#L117-L151
  registerBuff(
    'm1_resRed_',
    enemyDebuff.common.resRed_.add(
      cmpGE(char.mindscape, 1, m1Debuff.ifOn(percent(dm.m1.resRed_)))
    )
  ),
  registerBuff(
    'm4_anomProf',
    ownBuff.combat.anomProf.add(cmpGE(char.mindscape, 4, dm.m4.anomProf))
  ),
  listHitBonus('m4_anomBuildup_', m4_anomBuildup_, 4),
  // Not limited to any attack.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/NangongYu_Talent_04.json#L145-L150
  registerBuff(
    'm6_dazeInc_',
    ownBuff.combat.dazeInc_.add(
      cmpGE(char.mindscape, 6, percent(dm.m6.dazeInc_))
    )
  ),
]

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm, ...impactHits),

  // Buffs
  ...core,
  ...ability,
  ...ultimate,
  ...mindscapes
)
export default sheet
