import type { NumNode, StrNode } from '@genshin-optimizer/pando/engine'
import {
  cmpEq,
  cmpGT,
  lookup,
  max,
  min,
  prod,
  subscript,
  sum,
  sumfrac,
  tagVal,
} from '@genshin-optimizer/pando/engine'
import type { Member, TagMapNodeEntries } from '../util'
import { enemy, own, ownBuff, percent } from '../util'
import { isStunned } from './enemy'
import { type OfBuilder, ownStats } from './vortexTiming'

const defLevelFactor = [
  -1, 50, 54, 58, 62, 66, 71, 76, 82, 88, 94, 100, 107, 114, 121, 129, 137, 145,
  153, 162, 172, 181, 191, 201, 211, 222, 233, 245, 256, 268, 281, 293, 306,
  319, 333, 347, 361, 375, 390, 405, 421, 436, 452, 469, 485, 502, 519, 537,
  555, 573, 592, 610, 629, 649, 669, 689, 709, 730, 751, 772, 794,
]

/**
 * DEF Multiplier against the `def` that a hit doesn't get past
 *
 * levelFactor / (max(def, 0) + levelFactor)
 */
export function defMultAgainst(def: NumNode) {
  return sumfrac(own.dmg.level_factor, max(def, 0))
}

/**
 * DEF Multiplier
 *
 * levelFactor / (max(def * (1 - defRed_ - defIgn_) * (1 - pen_) - pen, 0) + levelFactor)
 * @param defIgn_ DEF ignore of the hit. Hits that have their own DEF ignore stat add it to the general one
 */
export function defMult(defIgn_: NumNode = own.final.defIgn_) {
  return defMultAgainst(
    sum(
      prod(
        enemy.common.def,
        sum(percent(1), prod(-1, enemy.common.defRed_), prod(-1, defIgn_)),
        sum(percent(1), prod(-1, own.final.pen_))
      ),
      prod(-1, own.final.pen)
    )
  )
}

/**
 * RES Multiplier
 *
 * 1 - res_ + resRed_ + every RES ignore of the hit
 * @param resIgn_ The RES ignores of the hit. They join the same sum, so that
 * the damage tooltip lists them side by side.
 */
export function resMult(...resIgn_: NumNode[]) {
  return sum(
    percent(1),
    prod(-1, enemy.common.res_),
    enemy.common.resRed_,
    ...resIgn_
  )
}

/**
 * CRIT Multiplier of standard and sheer dmg
 * @param critMode How to count CRITs, one of `critMode`'s values
 * @param crit_ CRIT Rate, from 0 to 1
 */
export function critMult(
  critMode: StrNode,
  crit_: NumNode,
  crit_dmg_: NumNode
) {
  return lookup(critMode, {
    crit: sum(percent(1), crit_dmg_),
    nonCrit: percent(1),
    avg: sum(percent(1), prod(crit_, crit_dmg_)),
    doubleCrit: sum(percent(1), crit_dmg_), // fallback, should not be possible to pick this option
  })
}

/**
 * Stun DMG Multiplier of anomaly dmg. Direct hits add `direct_stun_` to it.
 */
const stunnedMult = cmpGT(
  own.final.veilVulnerabilityCap_,
  0,
  min(sum(percent(1), own.final.veilVulnerabilityCap_), enemy.common.stun_),
  isStunned.ifOn(
    // A special Stun DMG Multiplier is a floor of 100% + bonus while
    // Stunned, and is added while not Stunned
    cmpGT(
      own.final.special_stun_mult_,
      0,
      max(enemy.common.stun_, sum(percent(1), own.final.special_stun_mult_)),
      enemy.common.stun_
    ),
    sum(enemy.common.unstun_, own.final.special_stun_mult_)
  )
)

/**
 * Independent DMG Multiplier. Each formula that multiplies DMG by a hit's own
 * factors has it once. DMG derived from the DMG of other hits already has it.
 *
 * The text of Sleepwalkerboo and Pom-Pom says that their DMG Bonus "is calculated
 * independently". The game keeps it in `Actor_BuddyDamageRatio`, which nothing
 * else in its data uses, so it adds up with neither the DMG Bonus nor the Buff
 * Bonus (`Actor_BuffDamageRatio`). Not confirmed in game yet: that it multiplies
 * (https://github.com/hiranaka99/zzz-optimizer/issues/776).
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Bangboo_Charley_MathSkill.json#L64
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Bangboo_Rabbit_MathSkill.json#L227
 *
 * It is always that of the member whose stats the hit reads by default, even if
 * other factors come from who built the Anomaly (`ofBuilder`) or from the Wind
 * owner. Unmeasured, like #466: whether the builder's counts there instead.
 *
 * Without such a bonus it is a plain 1, which the damage tooltip leaves out.
 */
export const independentDmgMult = cmpEq(
  own.final.indep_dmg_,
  0,
  1,
  own.dmg.indep_dmg_mult_
)

// Vortex resolves the Wind owner's Anomaly DMG bonus and RES ignore against
// the consumed attribute. The contributor supplies the DMG Bonus Multiplier.
// The Direct DMG Multiplier is not shared: Anomaly, Disorder, Vortex and
// Abloom damage aren't direct DMG (HakushinData noun.json 3000010–3000011,
// TextMap Wind_System_Debuff_Des, #293). `prep.ts` adds it to direct hits.
// Direct hits also have their own RES Multiplier, with `direct_resIgn_` (#381),
// and Stun DMG Multiplier, with `direct_stun_` (#506).
function sharedDamageFactors({
  owner,
  res_mult_ = ownBuff.dmg.res_mult_,
  stunned_mult_ = ownBuff.dmg.stunned_mult_,
  ofBuilder = ownStats,
}: {
  owner?: Member
  res_mult_?: typeof own.dmg.res_mult_
  stunned_mult_?: typeof own.dmg.stunned_mult_
  ofBuilder?: OfBuilder
}) {
  const resolution = (factor: typeof own.dmg.buff_mult_) =>
    owner ? factor.withTag({ src: owner }) : factor
  return [
    ofBuilder(ownBuff.dmg.dmg_mult_),
    // Vortex accepts the owner's active Anomaly DMG bonuses in the same
    // multiplier as Catalysis. Keep the extra tag local to that read so it
    // cannot affect buildup, DEF ignore or the conditions that trigger buffs.
    // https://github.com/hiranaka99/zzz-optimizer/issues/287#issuecomment-7866601070
    owner
      ? cmpEq(
          tagVal('damageType1'),
          'vortex',
          ownBuff.dmg.buff_mult_.withTag({
            src: owner,
            damageType2: 'anomaly',
          }),
          resolution(ownBuff.dmg.buff_mult_)
        )
      : ownBuff.dmg.buff_mult_,
    independentDmgMult,
    resolution(res_mult_),
    ownBuff.dmg.dmg_taken_mult_,
    stunned_mult_,
  ]
}
// Only this factor uses buildup AP. Other effects on the same hit (e.g.
// Timeweaver's Disorder threshold) still read the contributor's current AP.
export const buildupApMult = own.dmg.ap_mult_.withTag({ buildup: 'anomaly' })

/**
 * @param base A fixed Abloom event replaces the normal base without changing the
 * contributor's other Anomaly factors.
 * @param ofBuilder For a hit that replays an Anomaly another squad member may
 * have built. The Anomaly stores its builder's "ATK, PEN, Anomaly Proficiency,
 * DMG Bonus, and other effects" (Anomaly Effect Strength, 3.4 tooltips_gen.json
 * 1000023). The reader triggers the hit and supplies the rest: flat DMG and
 * CRIT, bonuses to that damage type, RES ignore and Stun. Unmeasured (#466):
 * which of those the builder supplies instead, and whether the builder's level,
 * Anomaly Base DMG and DEF ignore are stored too, as assumed here.
 */
export const anomalyDamage = (
  owner?: Member,
  base: NumNode = own.formula.anomalyDmgBase,
  ofBuilder: OfBuilder = ownStats
) =>
  prod(
    sum(
      prod(base, ofBuilder(own.dmg.anom_base_mult_)),
      own.final.anom_flat_dmg
    ),
    own.dmg.anomaly_crit_mult_,
    ...sharedDamageFactors({ owner, ofBuilder }),
    ofBuilder(own.dmg.def_mult_),
    ofBuilder(buildupApMult),
    ofBuilder(own.dmg.anom_lvl_mult_)
  )

const data: TagMapNodeEntries = [
  // Shared by direct hits: standard, sheer and sharp dmg
  ...sharedDamageFactors({
    res_mult_: ownBuff.dmg.direct_res_mult_,
    stunned_mult_: ownBuff.dmg.direct_stunned_mult_,
  }).map((buff) => ownBuff.dmg.shared.add(buff)),

  // Level Factor of the DEF Multiplier
  ownBuff.dmg.level_factor.add(subscript(own.char.lvl, defLevelFactor)),
  // AP Multiplier
  ownBuff.dmg.ap_mult_.add(prod(own.final.anomProf, 0.01)),
  // Anomaly Level Multiplier: 1 + 1/59 * (level - 1)
  ownBuff.dmg.anom_lvl_mult_.add(sum(1, prod(1 / 59, sum(own.char.lvl, -1)))),

  // DMG Bonus Multiplier
  ownBuff.dmg.dmg_mult_.add(
    sum(percent(1), own.final.dmg_, own.final.common_dmg_)
  ),
  // Buff Multiplier (e.g. Timeweaver Disorder DMG Bonus)
  ownBuff.dmg.buff_mult_.add(sum(percent(1), own.final.buff_)),
  // Independent DMG Multiplier
  ownBuff.dmg.indep_dmg_mult_.add(sum(percent(1), own.final.indep_dmg_)),
  // DEF Multiplier of anomaly dmg
  ownBuff.dmg.def_mult_.add(defMult()),
  // DEF Multiplier of standard dmg, which also ignores DEF by `direct_defIgn_`
  ownBuff.dmg.direct_def_mult_.add(
    defMult(sum(own.final.defIgn_, own.final.direct_defIgn_))
  ),
  // DEF Multiplier of sharp dmg, which also ignores DEF by `sharp_defIgn_`
  ownBuff.dmg.sharp_def_mult_.add(
    defMult(
      sum(own.final.defIgn_, own.final.direct_defIgn_, own.final.sharp_defIgn_)
    )
  ),
  // RES Multiplier of anomaly dmg
  ownBuff.dmg.res_mult_.add(resMult(own.final.resIgn_)),
  // RES Multiplier of standard, sheer and sharp dmg
  ownBuff.dmg.direct_res_mult_.add(
    resMult(own.final.resIgn_, own.final.direct_resIgn_)
  ),
  // DMG Taken Multiplier
  ownBuff.dmg.dmg_taken_mult_.add(
    sum(percent(1), enemy.common.dmgInc_, prod(-1, enemy.common.dmgRed_))
  ),
  // Stun DMG Multiplier of anomaly dmg
  ownBuff.dmg.stunned_mult_.add(stunnedMult),
  // Stun DMG Multiplier of standard, sheer and sharp dmg. The damage tooltip
  // leaves `direct_stun_` out when it adds nothing.
  ownBuff.dmg.direct_stunned_mult_.add(
    cmpGT(
      isStunned.ifOn(own.final.direct_stun_),
      0,
      sum(stunnedMult, own.final.direct_stun_),
      stunnedMult
    )
  ),

  // Standard dmg Crit Multiplier
  ownBuff.dmg.crit_mult_.add(
    critMult(
      cmpGT(own.common.guaranteedCrit, 0, 'crit', own.common.critMode),
      own.common.cappedCrit_,
      own.final.crit_dmg_
    )
  ),

  // Sharp dmg Laceration Multiplier
  ownBuff.dmg.laceration_mult_.add(
    lookup(own.common.critMode, {
      crit: sum(percent(1), own.final.laceration_dmg_),
      doubleCrit: prod(
        sum(percent(1), own.final.laceration_dmg_),
        sum(percent(1), own.final.laceration_dmg_)
      ),
      nonCrit: percent(1),
      avg: prod(
        sum(
          percent(1),
          prod(own.common.cappedCrit_, own.final.laceration_dmg_)
        ),
        sum(
          percent(1),
          prod(
            min(max(sum(own.final.crit_, percent(-1)), percent(0)), percent(1)),
            own.final.laceration_dmg_
          )
        )
      ),
    })
  ),

  // Sheer dmg Sheer Multiplier
  ownBuff.dmg.sheer_mult_.add(sum(percent(1), own.final.sheer_dmg_)),

  // Sharp dmg Sharp Multiplier
  ownBuff.dmg.sharp_mult_.add(sum(percent(1), own.final.sharp_dmg_)),

  // Anomaly Base DMG Multiplier
  ownBuff.dmg.anom_base_mult_.add(sum(percent(1), own.final.anom_base_)),

  // Anomaly Crit Multiplier
  ownBuff.dmg.anomaly_crit_mult_.add(
    lookup(own.common.critMode, {
      crit: sum(percent(1), own.final.anom_crit_dmg_),
      nonCrit: percent(1),
      avg: sum(
        percent(1),
        prod(own.common.anom_cappedCrit_, own.final.anom_crit_dmg_)
      ),
      doubleCrit: sum(percent(1), own.final.anom_crit_dmg_), // fallback, should not be possible to pick this option
    })
  ),
  // Direct DMG Multiplier, of standard, sheer and sharp dmg only. Windswept's
  // bonus belongs here, apart from the DMG Taken Multiplier (#283):
  // https://github.com/hiranaka99/zzz-optimizer/issues/283#issuecomment-7868427157
  ownBuff.dmg.direct_dmg_mult_.add(sum(percent(1), own.final.direct_dmg_)),
]
export default data
