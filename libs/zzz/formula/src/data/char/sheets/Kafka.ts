import {
  cmpGE,
  max,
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
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Kafka'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]
const baseTag = getBaseTag(data_gen)

/**
 * Numbers that only exist in skill description text (or in `{CAL:…}` expressions), so the
 * stats generator does not produce them. Re-check them against the 3.4 text after a data bump.
 */
const kitText = {
  // EX Special Attack: Nocturne Hunt - Aria: "When the attack hits an enemy not affected by
  // an Electric Attribute Anomaly, Anomaly Buildup Rate is increased by 50%."
  aria_anomBuildup_: 0.5,
} as const

const { no_electric_anomaly } = allBoolConditionals(key)

const aria_anomBuildup_ = ownBuff.combat.anomBuildup_.add(
  no_electric_anomaly.ifOn(percent(kitText.aria_anomBuildup_))
)

const { char } = own

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Per-hit buffs
    ...[0, 1].map((i) =>
      dmgDazeAndAnomOverride(
        dm,
        'special',
        'EXSpecialAttackNocturneHuntAria',
        i,
        { ...baseTag, damageType1: 'exSpecial' },
        'atk',
        undefined,
        aria_anomBuildup_
      )
    )
  ),

  // Core Passive
  registerBuff(
    'core_anomProf',
    ownBuff.combat.anomProf.add(subscript(char.core, dm.core.anomProf))
  ),
  registerBuff(
    'core_disorder_special_stun_mult_',
    teamBuff.combat.special_stun_mult_.addWithDmgType(
      'disorder',
      percent(subscript(char.core, dm.core.disorder_stun_mult_))
    )
  ),

  // Buffs
  registerBuff(
    'ability_anomMas',
    ownBuff.combat.anomMas.add(
      cmpGE(
        sum(
          team.common.count.withSpecialty('anomaly'),
          team.common.count.withSpecialty('support')
        ),
        2,
        min(
          dm.ability.max_anomMas,
          prod(
            max(0, sum(own.initial.enerRegen, -dm.ability.initial_enerRegen)),
            dm.ability.anomMas,
            percent(1 / dm.ability.enerRegenStep)
          )
        )
      )
    )
  ),
  registerBuff(
    'aria_anomBuildup_',
    aria_anomBuildup_,
    undefined,
    undefined,
    false
  )
)
export default sheet
