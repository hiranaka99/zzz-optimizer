import {
  min,
  type NumNode,
  prod,
  sum,
  tag,
} from '@genshin-optimizer/pando/engine'
import { enemy, own, percent } from '../util'
import { critMult, defMultAgainst, resMult } from './dmg'
import { isStunned } from './enemy'

/** The factors of `summonDmg` that differ from those of the Agent's own hits */
type SummonFactor =
  | 'crit_mult_'
  | 'direct_res_mult_'
  | 'direct_stunned_mult_'
  | 'direct_def_mult_'

/** Names a factor like the Agent's own, so the damage tooltip gives it a row */
const factor = (q: SummonFactor, value: NumNode): NumNode =>
  tag(value, { et: 'own', qt: 'dmg', q })

/**
 * CRIT Multiplier of a summon
 * @param crit_ The CRIT Rate it inherits, without a cap
 * @param crit_dmg_ The CRIT DMG it inherits, plus what it gains itself
 */
export function summonCritMult(crit_: NumNode, crit_dmg_: NumNode): NumNode {
  return critMult(own.common.critMode, min(crit_, percent(1)), crit_dmg_)
}

/**
 * DMG of a direct hit by a summon that has stats of its own, instead of its
 * Agent's. It is built up from what the summon has, so no bonus of the Agent or
 * the squad reaches it unless it is passed in here:
 * - the Agent's level
 * - `own.formula.standardDmgBase`, with the ATK that the summon has
 * - its CRIT Multiplier
 * - the enemy's DEF, RES, DMG Taken and Stun DMG Multiplier, and the DMG that
 *   Windswept and Contamination add to direct hits on the enemy
 *
 * That leaves out DMG Bonus, Buff Bonus, Independent DMG Bonus, flat DMG,
 * additions to the DMG Multiplier (`addlMult_`, `mv_mult_`), PEN, PEN Ratio,
 * every DEF and RES ignore, and buffs that raise the attacker's Stun DMG
 * Multiplier, such as `direct_stun_`.
 * @param critMult_ 1 for a summon that inherits no CRIT stats
 */
export function summonDmg(critMult_: NumNode): NumNode {
  return prod(
    own.formula.standardDmgBase,
    factor('crit_mult_', critMult_),
    factor('direct_res_mult_', resMult()),
    own.dmg.dmg_taken_mult_,
    factor(
      'direct_stunned_mult_',
      isStunned.ifOn(enemy.common.stun_, enemy.common.unstun_)
    ),
    // Only DMG that the enemy receives more of: the game writes it to the enemy's
    // Actor_WindDirectDamageTakeRatio, see `ability_direct_dmg_` in Roxy's sheet.
    // A `direct_dmg_` that an Agent's own hits gain must not be read here.
    own.dmg.direct_dmg_mult_,
    factor(
      'direct_def_mult_',
      defMultAgainst(
        prod(enemy.common.def, sum(percent(1), prod(-1, enemy.common.defRed_)))
      )
    )
  )
}
