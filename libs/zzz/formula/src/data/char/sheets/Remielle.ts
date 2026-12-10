import type { NumNode } from '@genshin-optimizer/pando/engine'
import {
  cmpGE,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  team,
  teamBuff,
} from '../../util'
import {
  atSkillLevel,
  entriesForChar,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Remielle'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]

const { char } = own

// Phase Flow: Remielle is in Phase Flow. Prismatic: the enemy has Prismatic
const { phaseFlow, prismatic } = allBoolConditionals(key)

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

  // Buffs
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
  )
)
export default sheet
