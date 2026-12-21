import { max, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/NangongYu'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  type TagMapNodeEntries,
  teamBuff,
} from '../../util'
import { delusionRepriseAtk } from '../delusionReprise'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'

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

const ultimate: TagMapNodeEntries[] = [
  registerBuff(
    'etherVeil_atk',
    teamBuff.combat.atk.add(delusionRepriseAtk(key, dm.etherVeil.atk))
  ),
]

// --- Mindscapes and precise charging (#416) ---

const mindscapes: TagMapNodeEntries[] = []

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),

  // Buffs
  ...core,
  ...ability,
  ...ultimate,
  ...mindscapes
)
export default sheet
