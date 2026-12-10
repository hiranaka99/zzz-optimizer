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

/**
 * Share by which Remielle's Refringe raises an Anomaly's Anomaly Effect Strength.
 * Remielle counts herself among the Anomaly agents.
 */
const refringeCoefficient = sum(
  prod(own.final.anomProf, percent(dm.core.refringe_per_anomProf)),
  cmpGE(
    team.common.count.withSpecialty('anomaly'),
    dm.core.refringe_anomalyAgents,
    percent(dm.core.refringe_anomalyAgents_bonus)
  ),
  cmpGE(char.mindscape, 2, percent(dm.m2.refringe_))
)

// Luminize replays the stored Voidflares. The engine can't follow a
// teammate's Anomaly into a Voidflare, so the user types in one teammate's
// Attribute Anomaly DMG before Refringe, shared by every stored Voidflare.
const { voidflareAnomalyDmg } = allNumConditionals(key, false, 0)

/**
 * Conditionals read 0 while unset, but an untouched sheet should replay a full
 * set of Voidflares. So the options count down from one fewer than the maximum
 * ("2", "1", "0"), and the unset state stands for the maximum.
 */
const storedVoidflareOptions = Array.from(
  { length: dm.core.maxVoidflares },
  (_, i) => `${dm.core.maxVoidflares - 1 - i}`
)
const { storedVoidflares: storedVoidflaresCond } = allListConditionals(
  key,
  storedVoidflareOptions
)
const storedVoidflares = storedVoidflaresCond.map(
  Object.fromEntries(storedVoidflareOptions.map((o) => [o, +o])),
  dm.core.maxVoidflares
)

/**
 * M1: Luminize ignores more of the enemy's RES. The input already has the
 * enemy's RES in it, so this is the ratio of the RES multiplier with the extra
 * RES ignore to the one without: (m + h) / m = sumfrac(m + h, -h). It reads
 * the RES against Lumiflux, not against the Voidflare's original attribute.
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

// Invitation to Bloom: Anomaly agents in the squad, Remielle included
const anomalyAgents = team.common.count.withSpecialty('anomaly')
/** `node` while another squad member is Anomaly or Covenant of Dayat, else 0 */
const invitationToBloom = (node: NumNode) =>
  cmpGE(
    // Remielle counts herself once in each
    sum(anomalyAgents, team.common.count.withFaction('CovenantOfDayat')),
    3,
    node
  )
/** The tier value for the squad's Anomaly agent count (1, 2 or 3) */
const byAnomalyAgents = (tiers: readonly number[]) =>
  percent(subscript(anomalyAgents, [0, ...tiers]))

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
    'radiantTurn_common_dmg_',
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
