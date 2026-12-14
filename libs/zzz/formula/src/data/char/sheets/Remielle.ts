import type { NumNode } from '@genshin-optimizer/pando/engine'
import {
  cmpEq,
  cmpGE,
  dynTag,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  allListConditionals,
  customDerivedDmg,
  notOwnBuff,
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
  ordinaryAvailable,
  ordinaryHit,
  ordinaryInputs,
} from '../ordinaryLuminize'
import { remielleFluxAttribute } from '../remielleFlux'
import {
  remielleSpecialMindscape,
  remielleSpecialSources,
} from '../remielleSpecialSources'
import {
  remielleStoredCount,
  storedSpecialVoidflares,
} from '../remielleVoidflares'
import {
  atSkillLevel,
  entriesForChar,
  type LevelScaling,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Remielle'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]

const { char } = own

// ZZZ 3.4, #172 [B], char_Remielle_gen.json at 829c5813b7b40ca4fd3cd41750aa52328a7a3c6e
// (Radiant Turn desc.3, Invitation to Bloom desc.1–2 and Mindscapes 1–2).
// Preserve the saved toggle values: unset = expired, 1 = active.
const { phaseFlow } = allListConditionals(key, ['active', 'radiantTurn'])
const inPhaseFlow = (node: NumNode) => cmpEq(phaseFlow.value, 1, node)
const { prismatic } = allListConditionals(key, ['active', 'lingering'])
// Both bonuses persist for 8s after removal, with independent eligibility.
const duringPrismaticBuffs = (node: NumNode) => cmpGE(prismatic.value, 1, node)

const { refringed } = allBoolConditionals(key)

const { m6SpecialVoidflares: specialSource } = allListConditionals(
  key,
  remielleSpecialSources.slice(1)
)

/** Anomaly agents in the squad, Remielle included */
const anomalyAgents = team.common.count.withSpecialty('anomaly')

/**
 * Share by which Remielle's Refringe raises an Anomaly's Anomaly Effect Strength.
 * Remielle counts herself among the Anomaly agents. CNPRODWin3.4.0 adds its
 * parts: base + Core rate × in-combat AP + squad bonus + M2.
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_UniqueSkill.json#L417-L470
 */
const refringeCoefficient = sum(
  prod(own.final.anomProf, percent(dm.core.refringe_per_anomProf)),
  cmpGE(
    anomalyAgents,
    dm.core.refringe_anomalyAgents,
    percent(dm.core.refringe_anomalyAgents_bonus)
  ),
  cmpGE(char.mindscape, 2, percent(dm.m2.refringe_))
)

/**
 * Luminize multiplier of a skill. The Core rate × her Anomaly Proficiency and
 * M4's 12% each raise the skill's multiplier by that share, so they multiply:
 * skill multiplier × (1 + Core rate × AP) × 1.12. Adding them instead misses
 * the recorded Special Voidflare hits, see `specialLuminizeDmg`.
 * CNPRODWin3.4.0 computes it from her in-combat AP as
 * `OFDR_Origin × (1 + OFDR_Coeff × ElementMystery_Battle) × TalentBonusCoeff`:
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_UniqueSkill.json#L417-L470
 */
function luminizeMult(skillLevel: NumNode, skillMult: LevelScaling) {
  return prod(
    atSkillLevel(skillLevel, skillMult, percent),
    sum(
      percent(1),
      prod(
        percent(subscript(char.core, dm.core.luminize_per_anomProf)),
        own.final.anomProf
      )
    ),
    sum(percent(1), cmpGE(char.mindscape, 4, percent(dm.m4.luminize_mult_)))
  )
}

/**
 * Luminize DMG, triggered after a skill ends
 * @param skillLevel Level of the skill that triggers it
 * @param skillMult Luminize multiplier of that skill
 * @param triggers How often the skill triggers Luminize
 */
function luminizeDmg(
  skillLevel: NumNode,
  skillMult: LevelScaling,
  triggers: NumNode | number = 1
) {
  return prod(
    cmpEq(ordinaryAvailable, 1, ordinaryHit.sum),
    sum(percent(1), refringeCoefficient),
    luminizeMult(skillLevel, skillMult),
    triggers
  )
}
/*
 * CNPRODWin3.4.0: Special Voidflares use Remielle's combat ATK, AP and PEN.
 * The stored AddedDamageRatio is 0.025 × level. This supersedes the general
 * DMG% claim in the 4399 guide, including Ode's squad DMG and Radiant Turn.
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_01.json#L201-L250
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L18072-L18080
 *
 * Entry Rainbow's End matches the recorded M1, M2 and M4 hits (325,244,
 * 379,925 and 452,110). M4 includes M3's skill levels and the 12% increase.
 * https://codecc2.github.io/Remielle-Cal-DMG/
 * https://codecc2.github.io/Remielle-Cal-DMG/remielle-test-m4.png
 *
 * Luminize takes universal Anomaly bonuses (Feathered Fate, Ode's wearer
 * bonus) and Sear, excluding Assault-specific effects. See v3.4
 * char_Phoenix_gen.json (Core and Additional Ability), char_Jane_gen.json,
 * disc_FeatheredFate_gen.json and wengine_OdeOfResurrectedWings_gen.json.
 * https://www.prydwen.gg/zenless/characters/phoenix
 * https://zzz.gachabase.net/guides/1/covenant-of-dayat-remielle-dan-guide#luminize
 */
/** Special Voidflares' DMG bonus per Remielle level, 150% at Lv. 60 */
const specialVoidflare_dmg_per_level = 0.025
/** Anomaly Effect Strength of one Special Voidflare */
const specialVoidflareStrength = prod(
  own.final.atk,
  own.dmg.ap_mult_,
  own.dmg.anom_lvl_mult_,
  sum(percent(1), prod(percent(specialVoidflare_dmg_per_level), char.lvl)),
  sum(percent(1), refringeCoefficient)
)

// M1 item ② identifies Attribute Flux specifically for Special Voidflares,
// including a Fire example: https://a.4399.cn/gl/53681368_359313.html
// With no teammate, nextMember points back at Remielle. Solo RES is unverified.
const specialMindscape = cmpEq(
  remielleFluxAttribute,
  'lumiflux',
  0,
  char.mindscape
)

// M4 refills the entire store for a subsequent cast. It never adds hits
// to the entry cast. See https://codecc2.github.io/Remielle-Cal-DMG/
// Radiant Turn alone also means Phase Flow has started since entry.
const fromSource = (
  kind: 'entry' | 'refill' | 'fourthHit',
  value: NumNode | number
) => cmpEq(specialSource.value, remielleSpecialSources.indexOf(kind), value)
// 3.4 char_Remielle_gen.json:270,285. Phase Flow clears the entry store.
const beforePhaseFlow = cmpEq(phaseFlow.value, 0, 1)
const specialAvailable = cmpGE(
  specialMindscape,
  specialSource.map(remielleSpecialMindscape, remielleSpecialMindscape.entry),
  sum(
    fromSource('entry', beforePhaseFlow),
    fromSource('fourthHit', cmpEq(phaseFlow.value, 1, 0, 1)),
    fromSource('refill', beforePhaseFlow)
  )
)
/**
 * Special Voidflare hits in a store holding `granted` Voidflares from entry or
 * the 4th hit, or `refilled` from the M4 refill. 4th-hit ones deal M6's share.
 */
const specialHits = (granted: NumNode, refilled: NumNode | number) =>
  sum(
    fromSource('entry', granted),
    fromSource(
      'fourthHit',
      prod(granted, percent(dm.m6.specialVoidflare_share_))
    ),
    fromSource('refill', refilled)
  )
/** A store holding only Special Voidflares */
const specialStore = specialHits(storedSpecialVoidflares, dm.core.maxVoidflares)

// One store of up to 3 Voidflares keeps the most recent. Every Special grant
// fills it, so the ordinary ones that arrived later push out the oldest
// Special ones, and one source covers all Special Voidflares left.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_UniqueSkill.json#L736-L748
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_01.json#L425-L435
/** Slots the ordinary Voidflares leave for Special ones */
const specialRoom = sum(dm.core.maxVoidflares, prod(-1, remielleStoredCount))
/** Special Voidflares left in the full store. None below M1 or once spent. */
const fullStoreSpecialCount = cmpGE(
  char.mindscape,
  remielleSpecialMindscape.entry,
  sum(
    fromSource('entry', min(storedSpecialVoidflares, specialRoom)),
    fromSource('fourthHit', min(storedSpecialVoidflares, specialRoom)),
    fromSource('refill', specialRoom)
  )
)
/** Special Voidflare hits in the full store */
const fullStoreSpecial = specialHits(
  min(storedSpecialVoidflares, specialRoom),
  specialRoom
)
/** Each kind the full store holds can be calculated */
const fullStoreAvailable = prod(
  ordinaryAvailable,
  cmpEq(fullStoreSpecialCount, 0, 1, specialAvailable)
)

/**
 * Luminize DMG of stored Special Voidflares, from Mindscape 1
 * @param skillLevel Level of the skill that triggers it
 * @param skillMult Luminize multiplier of that skill
 * @param triggers How often the skill triggers Luminize
 * @param store Special Voidflare hits, a store of Special Voidflares only by default
 */
function specialLuminizeDmg(
  skillLevel: NumNode,
  skillMult: LevelScaling,
  triggers: NumNode | number = 1,
  store: NumNode = specialStore
) {
  return cmpGE(
    specialAvailable,
    1,
    prod(
      specialVoidflareStrength,
      store,
      luminizeMult(skillLevel, skillMult),
      own.dmg.anomaly_crit_mult_,
      own.dmg.buff_mult_,
      // Only resolve RES against the Flux attribute. Physical Luminize
      // remains distinct from Assault, including Jane's Gnawed bonuses.
      sum(
        dynTag(own.dmg.res_mult_, { attribute: remielleFluxAttribute }),
        percent(dm.m1.luminize_resIgn_)
      ),
      own.dmg.def_mult_,
      own.dmg.dmg_taken_mult_,
      own.dmg.stunned_mult_,
      triggers
    )
  )
}
/**
 * Luminize DMG of the whole store, ordinary and Special Voidflares together,
 * withheld unless every kind it holds can be calculated
 * @param skillLevel Level of the skill that triggers it
 * @param skillMult Luminize multiplier of that skill
 * @param triggers How often the skill triggers Luminize
 */
function fullStoreLuminizeDmg(
  skillLevel: NumNode,
  skillMult: LevelScaling,
  triggers: NumNode | number = 1
) {
  return cmpEq(
    fullStoreAvailable,
    1,
    sum(
      luminizeDmg(skillLevel, skillMult, triggers),
      specialLuminizeDmg(skillLevel, skillMult, triggers, fullStoreSpecial)
    )
  )
}
/** M6: Rainbow's End and Fleeting Grace trigger Luminize twice */
const m6_basicTriggers = cmpGE(char.mindscape, 6, dm.m6.luminizeTriggers, 1)
// Preserve the saved catalog tag and keep Luminize distinct from Assault.
// Ordinary hits resolve the stored attribute separately.
const luminizeArg = {
  dmgTag: { attribute: 'lumiflux', damageType1: 'anomaly' },
} as const
const ordinaryLuminizeArg = {
  ...luminizeArg,
  cond: cmpEq(ordinaryAvailable, 1, 'infer', ''),
}
const specialLuminizeArg = {
  ...luminizeArg,
  cond: cmpGE(specialAvailable, 1, 'infer', ''),
}
const fullStoreLuminizeArg = {
  ...luminizeArg,
  cond: cmpEq(fullStoreAvailable, 1, 'infer', ''),
}

/** `node` while another squad member is Anomaly or Covenant of Dayat, else 0 */
const invitationToBloom = (node: NumNode) =>
  cmpGE(
    // Remielle counts herself once in each
    sum(anomalyAgents, team.common.count.withFaction('CovenantOfDayat')),
    3,
    node
  )
/**
 * Invitation to Bloom: the value of the highest tier whose Anomaly agent count
 * (`dm.ability.anomalyAgents`) the squad reaches, else 0
 */
const byAnomalyAgents = (tiers: readonly number[]) =>
  percent(
    dm.ability.anomalyAgents.reduce<NumNode | number>(
      (below, count, i) => cmpGE(anomalyAgents, count, tiers[i], below),
      0
    )
  )

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),
  ...ordinaryInputs,

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),
  ...customDerivedDmg(
    'assist_luminize_dmg',
    luminizeDmg(char.assist, dm.luminize.flowerFeatherDance),
    ordinaryLuminizeArg
  ),
  ...customDerivedDmg(
    'ult_luminize_dmg',
    luminizeDmg(char.chain, dm.luminize.dazzlingCurtainCall),
    ordinaryLuminizeArg
  ),
  ...customDerivedDmg(
    'basic_rainbowsEnd_luminize_dmg',
    luminizeDmg(char.basic, dm.luminize.rainbowsEnd, m6_basicTriggers),
    ordinaryLuminizeArg
  ),
  ...customDerivedDmg(
    'basic_fleetingGrace_luminize_dmg',
    luminizeDmg(char.basic, dm.luminize.fleetingGrace, m6_basicTriggers),
    ordinaryLuminizeArg
  ),
  ...customDerivedDmg(
    'assist_specialLuminize_dmg',
    specialLuminizeDmg(char.assist, dm.luminize.flowerFeatherDance),
    specialLuminizeArg
  ),
  ...customDerivedDmg(
    'ult_specialLuminize_dmg',
    specialLuminizeDmg(char.chain, dm.luminize.dazzlingCurtainCall),
    specialLuminizeArg
  ),
  ...customDerivedDmg(
    'basic_rainbowsEnd_specialLuminize_dmg',
    specialLuminizeDmg(char.basic, dm.luminize.rainbowsEnd, m6_basicTriggers),
    specialLuminizeArg
  ),
  ...customDerivedDmg(
    'basic_fleetingGrace_specialLuminize_dmg',
    specialLuminizeDmg(char.basic, dm.luminize.fleetingGrace, m6_basicTriggers),
    specialLuminizeArg
  ),
  ...customDerivedDmg(
    'assist_fullStoreLuminize_dmg',
    fullStoreLuminizeDmg(char.assist, dm.luminize.flowerFeatherDance),
    fullStoreLuminizeArg
  ),
  ...customDerivedDmg(
    'ult_fullStoreLuminize_dmg',
    fullStoreLuminizeDmg(char.chain, dm.luminize.dazzlingCurtainCall),
    fullStoreLuminizeArg
  ),
  ...customDerivedDmg(
    'basic_rainbowsEnd_fullStoreLuminize_dmg',
    fullStoreLuminizeDmg(char.basic, dm.luminize.rainbowsEnd, m6_basicTriggers),
    fullStoreLuminizeArg
  ),
  ...customDerivedDmg(
    'basic_fleetingGrace_fullStoreLuminize_dmg',
    fullStoreLuminizeDmg(
      char.basic,
      dm.luminize.fleetingGrace,
      m6_basicTriggers
    ),
    fullStoreLuminizeArg
  ),

  // Buffs
  // Shown on her sheet only: Remielle has no Attribute Anomaly of her own
  registerBuff(
    'core_refringeCoefficient',
    ownBuff.combat.anomEffect_.add(refringeCoefficient),
    undefined,
    false,
    false
  ),
  // The enhancement belongs to the Anomaly, including reactions that use it.
  registerBuff(
    'core_refringed_anomEffect_',
    notOwnBuff.combat.anomEffect_.add(refringed.ifOn(refringeCoefficient))
  ),
  // Radiant Turn: squad DMG for 60s from the latest Phase Flow entry
  registerBuff(
    'special_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      cmpGE(
        phaseFlow.value,
        1,
        atSkillLevel(char.special, dm.radiantTurn.common_dmg_, percent)
      )
    )
  ),
  // Invitation to Bloom: squad ATK from Remielle's initial ATK, no toggle.
  // CNPRODWin3.4.0 reads `property(Attack)`, not `Atk_Battle`:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_MathSkill.json#L215-L234
  registerBuff(
    'ability_atk',
    teamBuff.combat.atk.add(
      invitationToBloom(
        min(
          dm.ability.max_atk,
          prod(own.initial.atk, byAnomalyAgents(dm.ability.atk_))
        )
      )
    )
  ),
  // Invitation to Bloom: Remielle's Daze in Phase Flow
  registerBuff(
    'ability_dazeInc_',
    ownBuff.combat.dazeInc_.add(
      invitationToBloom(inPhaseFlow(byAnomalyAgents(dm.ability.dazeInc_)))
    )
  ),
  // Invitation to Bloom: squad Anomaly Buildup Rate
  registerBuff(
    'ability_anomBuildup_',
    teamBuff.combat.anomBuildup_.add(
      invitationToBloom(duringPrismaticBuffs(percent(dm.ability.anomBuildup_)))
    )
  ),
  // M1: the other members' Attribute Anomaly DMG in Phase Flow. Like Jane's M4
  // and Feathered Fate, "Attribute Anomaly DMG" is the anomaly damage type only.
  // CNPRODWin3.4.0 matches `AbnormalDamage` hits, not `Disorder` or `Abloom`:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_01.json#L439-L456
  registerBuff(
    'm1_anomaly_dmg_',
    notOwnBuff.combat.buff_.addWithDmgType(
      'anomaly',
      cmpGE(char.mindscape, 1, inPhaseFlow(percent(dm.m1.anomaly_dmg_)))
    )
  ),
  // M2: Anomaly agents' Anomaly DMG ignores DEF during the Prismatic buff.
  // Remielle resolves DEF at hit time for both kinds of Voidflare.
  // CNPRODWin3.4.0 matches `AbnormalDamage` hits, not `Disorder` or `Abloom`:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_02.json#L72-L101
  registerBuff(
    'm2_anomaly_defIgn_',
    teamBuff.combat.defIgn_.addWithDmgType(
      'anomaly',
      cmpGE(
        char.mindscape,
        2,
        duringPrismaticBuffs(
          cmpEq(target.char.specialty, 'anomaly', percent(dm.m2.defIgn_))
        )
      )
    )
  )
)
export default sheet
