import type { NumNode } from '@genshin-optimizer/pando/engine'
import {
  cmpEq,
  cmpGE,
  min,
  prod,
  subscript,
  sum,
  sumfrac,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  allListConditionals,
  allNumConditionals,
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
  remielleStoredVoidflareOptions,
  remielleStoredVoidflares,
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

// Phase Flow: Remielle is in Phase Flow. Prismatic: the enemy has Prismatic
const { phaseFlow, prismatic, refringed } = allBoolConditionals(key)

/** Anomaly agents in the squad, Remielle included */
const anomalyAgents = team.common.count.withSpecialty('anomaly')

/**
 * Share by which Remielle's Refringe raises an Anomaly's Anomaly Effect Strength.
 * Remielle counts herself among the Anomaly agents.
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

// Luminize replays the stored Voidflares. The engine can't follow a
// teammate's Anomaly into a Voidflare, so the user types in one teammate's
// Attribute Anomaly DMG before Refringe, shared by every stored Voidflare.
const { voidflareAnomalyDmg } = allNumConditionals(key, false, 0)

// Stored Voidflares: unset stands for a full set, see `remielleStoredVoidflares`
const { storedVoidflares: storedVoidflaresCond } = allListConditionals(
  key,
  remielleStoredVoidflareOptions
)
const storedVoidflares = storedVoidflaresCond.map(
  Object.fromEntries(
    remielleStoredVoidflareOptions.map((o, i) => [
      o,
      remielleStoredVoidflares(i + 1),
    ])
  ),
  remielleStoredVoidflares(0)
)

/**
 * M1: Luminize ignores more of the enemy's RES. The input already has the
 * enemy's RES in it, so this is the ratio of the RES multiplier with the extra
 * RES ignore to the one without: (m + h) / m = sumfrac(m + h, -h).
 *
 * An approximation: m is Remielle's own RES multiplier against Lumiflux (the
 * enemy's Lumiflux RES less her RES ignore), not the RES multiplier the
 * teammate's input was computed with (the Voidflare's original attribute and
 * the teammate's RES ignore). The two differ when the enemy's RES or the RES
 * ignore differ between them.
 */
const m1_luminize_resRatio = cmpGE(
  char.mindscape,
  1,
  sumfrac(
    sum(own.dmg.res_mult_, percent(dm.m1.luminize_resIgn_)),
    percent(-dm.m1.luminize_resIgn_)
  ),
  1
)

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
    voidflareAnomalyDmg,
    storedVoidflares,
    // A Voidflare is a Refringed Anomaly, whatever the "Refringed" toggle says
    sum(percent(1), refringeCoefficient),
    sum(
      atSkillLevel(skillLevel, skillMult, percent),
      prod(
        percent(subscript(char.core, dm.core.luminize_per_anomProf)),
        own.final.anomProf
      ),
      cmpGE(char.mindscape, 4, percent(dm.m4.luminize_mult_))
    ),
    // Remielle's anomaly-type Buff multiplier, e.g. Feathered Fate 4pc. Her
    // ATK, DMG%, PEN, CRIT and the enemy's DEF are already in the input.
    own.dmg.buff_mult_,
    m1_luminize_resRatio,
    triggers
  )
}
/** M6: Rainbow's End and Fleeting Grace trigger Luminize twice */
const m6_basicTriggers = cmpGE(char.mindscape, 6, dm.m6.luminizeTriggers, 1)
/** Luminize is anomaly-type DMG of Remielle's attribute */
const luminizeArg = {
  dmgTag: { attribute: 'lumiflux', damageType1: 'anomaly' },
} as const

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

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),
  ...customDerivedDmg(
    'assist_luminize_dmg',
    luminizeDmg(char.assist, dm.luminize.flowerFeatherDance),
    luminizeArg
  ),
  ...customDerivedDmg(
    'ult_luminize_dmg',
    luminizeDmg(char.chain, dm.luminize.dazzlingCurtainCall),
    luminizeArg
  ),
  ...customDerivedDmg(
    'basic_rainbowsEnd_luminize_dmg',
    luminizeDmg(char.basic, dm.luminize.rainbowsEnd, m6_basicTriggers),
    luminizeArg
  ),
  ...customDerivedDmg(
    'basic_fleetingGrace_luminize_dmg',
    luminizeDmg(char.basic, dm.luminize.fleetingGrace, m6_basicTriggers),
    luminizeArg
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
  // Raises the other members' Attribute Anomaly DMG by the Refringe Coefficient
  registerBuff(
    'core_refringed_anomEffect_',
    notOwnBuff.combat.anomEffect_.add(refringed.ifOn(refringeCoefficient))
  ),
  // Radiant Turn: squad DMG while Remielle is in Phase Flow
  registerBuff(
    'special_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      phaseFlow.ifOn(
        atSkillLevel(char.special, dm.radiantTurn.common_dmg_, percent)
      )
    )
  ),
  // Invitation to Bloom: squad ATK from Remielle's initial ATK, no toggle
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
      invitationToBloom(phaseFlow.ifOn(byAnomalyAgents(dm.ability.dazeInc_)))
    )
  ),
  // Invitation to Bloom: squad Anomaly Buildup Rate against a Prismatic enemy
  registerBuff(
    'ability_anomBuildup_',
    teamBuff.combat.anomBuildup_.add(
      invitationToBloom(prismatic.ifOn(percent(dm.ability.anomBuildup_)))
    )
  ),
  // M1: the other members' Attribute Anomaly DMG in Phase Flow. Like Jane's M4
  // and Feathered Fate, "Attribute Anomaly DMG" is the anomaly damage type only
  registerBuff(
    'm1_anomaly_dmg_',
    notOwnBuff.combat.buff_.addWithDmgType(
      'anomaly',
      cmpGE(char.mindscape, 1, phaseFlow.ifOn(percent(dm.m1.anomaly_dmg_)))
    )
  ),
  // M2: Anomaly agents' Anomaly DMG ignores DEF against a Prismatic enemy.
  // Luminize replays a DMG that already had DEF applied, so it is unaffected
  registerBuff(
    'm2_anomaly_defIgn_',
    teamBuff.combat.defIgn_.addWithDmgType(
      'anomaly',
      cmpGE(
        char.mindscape,
        2,
        prismatic.ifOn(
          cmpEq(target.char.specialty, 'anomaly', percent(dm.m2.defIgn_))
        )
      )
    )
  )
)
export default sheet
