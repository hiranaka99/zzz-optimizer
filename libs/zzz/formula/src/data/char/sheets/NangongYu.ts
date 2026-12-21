import type { NumNode } from '@genshin-optimizer/pando/engine'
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
  team,
  teamBuff,
} from '../../util'
import { delusionRepriseAtk } from '../delusionReprise'
import {
  enemyStunned,
  entriesForChar,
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

// "When another character in your squad is an Anomaly character or shares the
// same Faction". Nangong Yu's own Faction counts once, so the check passes at 2.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1511.json#L1472
const ability_check = (value: NumNode | number) =>
  cmpGE(
    sum(
      team.common.count.withSpecialty('anomaly'),
      team.common.count.withFaction(data_gen.faction)
    ),
    2,
    value
  )

// The game adds both bonuses to each squad member's hits when the target is
// Stunned. The second one checks for the Chain Attack tags (`AttackQTE` and
// `NormalQTE`). Ultimates have `ExQTE` instead, see Aria's sheet.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/NangongYu_MathSkill.json#L1295-L1335
const onStunned = (value: NumNode | number) =>
  ability_check(cmpGE(enemyStunned(key), 1, value))

/**
 * The third hit of Adorable Explosive Impact or the Ultimate hit the enemy, and
 * Misstep has not ended with a Stun since
 */
const { misstep } = allBoolConditionals(key)

const ability: TagMapNodeEntries[] = [
  registerBuff(
    'ability_anomBuildup_',
    teamBuff.combat.anomBuildup_.add(
      onStunned(percent(dm.ability.anomBuildup_))
    )
  ),
  registerBuff(
    'ability_chain_anomBuildup_',
    teamBuff.combat.anomBuildup_.addWithDmgType(
      'chain',
      onStunned(percent(dm.ability.chain_anomBuildup_))
    )
  ),
  // Gated by Stun because Veil Vulnerability hits read the Stun DMG Multiplier
  // on enemies that aren't Stunned too. M2 adds to the same value.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/NangongYu_Talent_02.json#L71-L81
  registerBuff(
    'ability_stun_',
    enemyDebuff.common.stun_.add(
      misstep.ifOn(
        onStunned(
          sum(
            percent(dm.ability.misstep_stun_),
            cmpGE(char.mindscape, 2, percent(dm.m2.misstep_stun_))
          )
        )
      )
    )
  ),
]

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
