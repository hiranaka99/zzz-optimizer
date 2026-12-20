import type { NumNode } from '@genshin-optimizer/pando/engine'
import {
  cmpGE,
  max,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats } from '@genshin-optimizer/zzz/stats'
import dm from '@genshin-optimizer/zzz/stats/char/Norma'
import {
  allBoolConditionals,
  allNumConditionals,
  customDmg,
  enemyDebuff,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  statScaledBaseDmg,
  type TagMapNodeEntry,
  team,
  teamBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  listHitBonus,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Norma'
const data_gen = allStats.char[key]
const { char } = own

// Core Passive: Precise Guidance.
// Reads out-of-combat CRIT Rate (`property(Crit)`, not `Crit_Battle`) and
// converts it continuously, with no rounding to whole percents:
// `min(cap, max(0, Crit − 0.5) × ratio)`.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_UniqueSkill.json#L73-L81
/** min(cap, steps of initial CRIT Rate over the threshold × per-step value), by Core level */
const fromInitialCrit = (
  threshold: number,
  step: number,
  perStep: readonly number[],
  cap: readonly number[]
) =>
  min(
    percent(subscript(char.core, cap)),
    prod(
      max(0, sum(own.initial.crit_, -threshold)),
      1 / step,
      percent(subscript(char.core, perStep))
    )
  )
const core_crit_dmg_ = fromInitialCrit(
  dm.core.crit_threshold,
  dm.core.crit_step,
  dm.core.crit_dmg_,
  dm.core.max_crit_dmg_
)
const core_dazeInc_ = fromInitialCrit(
  dm.core.daze_threshold,
  dm.core.daze_step,
  dm.core.dazeInc_,
  dm.core.max_dazeInc_
)

// Unconfirmed (#254): whether turret attacks count as Special or EX Special
// Attack DMG. The generator's types are kept wherever this matters.
// https://github.com/hiranaka99/zzz-optimizer/issues/254

// --- Additional Ability: Advantage in Numbers (and M2) ---

// 3.4 char_Norma_gen.json:245: "When another character in your squad is an
// Attack or Rupture character, or shares the same Faction". Norma counts
// once for her Faction, so the check passes at 2 (Aria counts the same way).
// Every effect is gated by ByMathSkillSuccess in the game data.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_MathSkill.json#L66-L115
const ability_check = (value: NumNode | number) =>
  cmpGE(
    sum(
      team.common.count.withSpecialty('attack'),
      team.common.count.withSpecialty('rupture'),
      team.common.count.withFaction(data_gen.faction)
    ),
    2,
    value
  )
const { enNahBarrage } = allBoolConditionals(key)
const { techDivide } = allNumConditionals(key, true, 0, dm.ability.max_stacks)

const ability = [
  // Each Tech Divide stack raises the enemy's Stun DMG Multiplier; M2 raises
  // the per-stack value.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_MathSkill.json#L193-L195
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_Talent_02.json#L29-L67
  registerBuff(
    'ability_stun_',
    enemyDebuff.common.stun_.add(
      ability_check(
        prod(
          techDivide,
          cmpGE(
            char.mindscape,
            2,
            percent(dm.m2.stun_),
            percent(dm.ability.stun_)
          )
        )
      )
    )
  ),
  // min(Max, Base + Level × PerLevel), the same form as Sigrid and Robin.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_MathSkill.json#L39
  // Despite the MathSkill key name `AS_TeamATKBonus`, the summon manager's
  // SelfATKBuffModifier applies it to Norma only.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_SummonManager.json#L497-L503
  registerBuff(
    'ability_atk',
    ownBuff.combat.atk.add(
      ability_check(
        enNahBarrage.ifOn(
          min(
            dm.ability.max_atk,
            sum(dm.ability.atk, prod(char.lvl, dm.ability.atkPerLevel))
          )
        )
      )
    )
  ),
  registerBuff(
    'ability_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      ability_check(enNahBarrage.ifOn(percent(dm.ability.common_dmg_)))
    )
  ),
]

// Mindscapes 1 and 6
const { warheadHit } = allBoolConditionals(key)
// ZenlessData e3945772, Norma_Talent_04.json: M6 raises the Daze of the
// Armor-Piercing Warheads and the DMG of the High-Explosive Warheads from both
// En-Nah Barrage and the turret missile bay (Explosive Experiment).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_Talent_04.json#L100-L136
// Hit order follows the skill params: En-Nah Barrage is Shot, Armor-Piercing,
// High-Explosive, then the Extended per-second versions of those three;
// Explosive Experiment is Additional Armor-Piercing, then High-Explosive.
const m6_ap_dazeInc_ = ownBuff.combat.dazeInc_.add(
  cmpGE(char.mindscape, 6, percent(dm.m6.ap_dazeInc_))
)
const m6_he_dmg_ = ownBuff.combat.common_dmg_.add(
  cmpGE(char.mindscape, 6, percent(dm.m6.he_dmg_))
)
type WarheadAbility =
  | 'EXSpecialAttackEnNahBarrage'
  | 'EXSpecialAttackExplosiveExperiment'
function warheadHits(
  hits: ReadonlyArray<readonly [WarheadAbility, number]>,
  bonus: TagMapNodeEntry
) {
  return hits.map(([ability, hit]) =>
    dmgDazeAndAnomOverride(
      dm,
      'special',
      ability,
      hit,
      // Explosive Experiment is a turret attack (#254, see above).
      { ...getBaseTag(data_gen), damageType1: 'exSpecial' },
      'atk',
      undefined,
      bonus
    )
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
    // Mindscape 6: Armor-Piercing, then High-Explosive Warheads
    ...warheadHits(
      [
        ['EXSpecialAttackEnNahBarrage', 1],
        ['EXSpecialAttackEnNahBarrage', 4],
        ['EXSpecialAttackExplosiveExperiment', 0],
      ],
      m6_ap_dazeInc_
    ),
    ...warheadHits(
      [
        ['EXSpecialAttackEnNahBarrage', 2],
        ['EXSpecialAttackEnNahBarrage', 5],
        ['EXSpecialAttackExplosiveExperiment', 1],
      ],
      m6_he_dmg_
    )
  ),

  // Core Passive
  registerBuff('core_crit_dmg_', ownBuff.combat.crit_dmg_.add(core_crit_dmg_)),
  // Only the EX Special Attack, Special Attack and Ultimate anim tags get the
  // Daze bonus; Chain Attacks do not.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_UniqueSkill.json#L184-L217
  // Turret attacks (#254, see above) get it as either type.
  ...(['exSpecial', 'special', 'ult'] as const).flatMap((type) =>
    ownBuff.combat.dazeInc_.addWithDmgType(type, core_dazeInc_)
  ),
  registerBuff(
    'core_dazeInc_',
    ownBuff.combat.dazeInc_.add(core_dazeInc_),
    'infer',
    false,
    false // Listed here and applied only by the per-type entries above.
  ),
  // In-combat Sheer Force (`property(SkipDefAttack_Battle)`) to flat ATK.
  // As a Stun Agent she gains Sheer Force only from squad buffs, so this does
  // not feed back into itself.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_UniqueSkill.json#L87-L89
  registerBuff(
    'core_atk',
    ownBuff.combat.atk.add(
      min(
        dm.core.max_atk,
        prod(
          own.final.sheerForce,
          dm.core.atk_per_sheerForce,
          1 / dm.core.sheerForce_step
        )
      )
    )
  ),

  // Mindscapes 1 and 6
  registerBuff(
    'm1_resRed_',
    enemyDebuff.common.resRed_.add(
      cmpGE(char.mindscape, 1, warheadHit.ifOn(percent(dm.m1.resRed_)))
    )
  ),
  // The warhead hit overrides apply these bonuses. Only list them here.
  listHitBonus('m6_ap_dazeInc_', m6_ap_dazeInc_, 6),
  listHitBonus('m6_he_dmg_', m6_he_dmg_, 6),
  // ZenlessData e3945772, Norma_Talent_04.json: missile DMG is a multiple of
  // in-combat ATK, considered Ultimate DMG.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_Talent_04.json#L60-L92
  // Unconfirmed (#257): no source gives the missiles Daze or Anomaly Buildup,
  // so only DMG is modelled.
  // https://github.com/hiranaka99/zzz-optimizer/issues/257
  ...customDmg(
    'm6_dmg',
    { ...getBaseTag(data_gen), damageType1: 'ult' },
    cmpGE(char.mindscape, 6, statScaledBaseDmg(own.final.atk, dm.m6.dmg))
  ),

  // Additional Ability
  ...ability
)
export default sheet
