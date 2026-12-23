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
  allNumConditionals,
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
import { abloomSource, listAbloom } from '../abloomSource'
import { delusionRepriseAtk } from '../delusionReprise'
import { enemyDisorderDmg } from '../enemyDisorder'
import {
  dmgDazeAndAnomOverride,
  enemyStunned,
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

// --- Core Passive (and M2): Vibrato Abloom ---

/** Vibrato stacks on the enemy when the Abloom triggers */
const { vibratoStacks } = allNumConditionals(
  key,
  true,
  0,
  dm.core.vibrato_maxStacks
)

// The stacks multiply the fixed multiplier. Without a stack on the enemy the
// game triggers no Abloom.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/NangongYu_UniqueSkill.json#L731-L732
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/NangongYu_UniqueSkill.json#L461-L478
const vibratoMult = prod(
  percent(dm.core.vibrato_abloom_mult),
  sum(
    percent(1),
    prod(
      vibratoStacks,
      sum(
        percent(dm.core.vibrato_perStack),
        cmpGE(char.mindscape, 2, percent(dm.m2.vibrato_perStack))
      )
    )
  )
)

const vibrato: TagMapNodeEntries[] = [
  abloomSource({
    name: 'vibratoAbloomDmg',
    owner: key,
    active: vibratoStacks,
    multiplier: vibratoMult,
  }),
  listAbloom(
    'vibrato_abloom_anom_mv_mult_',
    'anom_mv_mult_',
    cmpGE(vibratoStacks, 1, vibratoMult)
  ),
]

// --- Additional Ability: Angel Captain ---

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

// --- Polarity Disorder ---

/**
 * 1 while something can trigger Polarity Disorder: Dance Prowess from the
 * Additional Ability, or a squad Chain Attack at Mindscape 2, which doesn't
 * check the Additional Ability.
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/NangongYu_Talent_02.json#L112-L390
 */
const polarityDisorder_available = cmpGE(char.mindscape, 2, 1, ability_check(1))

/**
 * Every trigger deals the same share, so this is one hit. That includes Aria's
 * Perfect Pitch, which consumes Nangong Yu's Dance Prowess.
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1511.json#L1483
 *
 * The original Disorder uses the stats of whoever built the Anomaly: "The
 * Disorder effect is calculated based on the original Anomaly"
 * (tooltips_gen.json 3000003). This is inferred from Yanagi's Polarity Disorder,
 * which followed Velina's ATK in 3.4 captures. Both triggers here set the same
 * attack properties as hers (`Actor_DisorderByAttackProperty`,
 * `Actor_DisorderDamageRatio`).
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/NangongYu_MathSkill.json#L466-L586
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/NangongYu_Talent_02.json#L290-L373
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/YanagiAbility/Yanagi_Exsp.json#L124-L165
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/YanagiAbility/Yanagi_Exsp.json#L392-L424
 * https://github.com/hiranaka99/zzz-optimizer/issues/276#issuecomment-7871838914
 *
 * Not confirmed in game (#466):
 * 1. The builder's stats, on a capture of Nangong Yu's own Polarity Disorder.
 * 2. Whether Mindscape 2's Chain Attack trigger deals 25% on Wind. The text has
 *    no exception, so it is assumed to. In the game data, the step that sets
 *    that trigger's ratio leaves out Wind, though its other steps and the
 *    Additional Ability include it.
 *    https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/NangongYu_Talent_02.json#L218-L255
 */
const polarityDisorder = enemyDisorderDmg(
  'polarityDisorder_dmg',
  cmpGE(
    polarityDisorder_available,
    1,
    // M2 lists its own share, which is the same number
    cmpGE(
      char.mindscape,
      2,
      percent(dm.m2.polarityDisorder),
      percent(dm.ability.polarityDisorder)
    )
  ),
  {
    cond: cmpGE(polarityDisorder_available, 1, 'infer', ''),
    fromBuilder: true,
  }
)

// --- Ultimate: Meteor Shower ---

/** The Ultimate activated Ether Veil: Delusion Reprise */
const { etherVeil } = allBoolConditionals(key)

const ultimate: TagMapNodeEntries[] = [
  registerBuff(
    'etherVeil_atk',
    teamBuff.combat.atk.add(
      delusionRepriseAtk(key, etherVeil, dm.etherVeil.atk)
    )
  ),
]

// --- Basic Attack: Adorable Explosive Impact ---

const { preciseCharging } = allBoolConditionals(key)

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

// --- Mindscapes ---

/** Adorable Explosive Impact or the EX Special Attack hit in the last 40s */
const { m1Debuff } = allBoolConditionals(key)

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

/** Vibrato: Modified stacks on the enemy when the Abloom triggers */
const { vibratoModifiedStacks } = allNumConditionals(
  key,
  true,
  0,
  dm.m6.vibrato_maxStacks
)

// Like Vibrato, but it reads its own stack bonus, so M2 doesn't raise it.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/NangongYu_Talent_04.json#L606-L607
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/NangongYu_Talent_04.json#L566-L575
const m6_activeStacks = cmpGE(char.mindscape, 6, vibratoModifiedStacks)
const vibratoModifiedMult = prod(
  percent(dm.m6.vibrato_abloom_mult),
  sum(percent(1), prod(vibratoModifiedStacks, percent(dm.m6.vibrato_perStack)))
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
  abloomSource({
    name: 'vibratoModifiedAbloomDmg',
    owner: key,
    active: m6_activeStacks,
    multiplier: vibratoModifiedMult,
  }),
  listAbloom(
    'vibratoModified_abloom_anom_mv_mult_',
    'anom_mv_mult_',
    cmpGE(m6_activeStacks, 1, vibratoModifiedMult)
  ),
]

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm, ...impactHits),
  ...polarityDisorder,

  // Buffs
  ...core,
  ...vibrato,
  ...ability,
  ...ultimate,
  ...mindscapes
)
export default sheet
