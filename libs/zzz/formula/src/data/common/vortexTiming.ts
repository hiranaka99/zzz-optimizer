import { cmpEq, cmpGE, max, prod, sum } from '@genshin-optimizer/pando/engine'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { gnawed } from '../char/janeConditionals'
import {
  allBoolConditionals,
  allNumConditionals,
  allStatics,
  own,
  team,
} from '../util'
import type { DisorderAttribute } from './anomaly'

export const { anomTimePassed } = allNumConditionals('anomaly', true, 0, 30)
const { vortexWindsweptFirst } = allBoolConditionals('anomaly')

// A single Vortex has the same clock from either member's target list.
const { vortexElapsed, windsweptFirst, vortexExtension } = allStatics('anomaly')
export const { corruptionExtension } = allStatics('Aria')
const { count } = team.common
const anomalyOrSupport = sum(
  count.withSpecialty('anomaly'),
  count.withSpecialty('support')
)
// CNPRODWin3.4.0, rev 21230404. Ability configuration overrides the defaults
// in the ability scripts. Gates follow the generated English character sheets.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json
// Burnice (L6408), Rina (L7947), Promeia (L17237) and
// Jane (L9049) extend the matching Anomaly for any squad member.
export const vortexTiming = [
  vortexElapsed.add(anomTimePassed),
  windsweptFirst.add(vortexWindsweptFirst.ifOn(1)),
  vortexExtension.fire.add(
    cmpEq(
      own.char.key,
      'Burnice',
      cmpGE(
        sum(count.withSpecialty('anomaly'), count.withFaction('SonsOfCalydon')),
        3,
        mappedStats.char.Burnice.ability.duration_extension
      )
    )
  ),
  vortexExtension.electric.add(
    cmpEq(
      own.char.key,
      'Rina',
      cmpGE(
        sum(count.electric, count.withFaction('VictoriaHousekeepingCo')),
        3,
        mappedStats.char.Rina.ability.shocked_duration
      )
    )
  ),
  // Only Aria provides this stat. Resolve it to zero on every other member
  // before taking the squad maximum, including when her sheet is unloaded.
  vortexExtension.ether.add(corruptionExtension.sum),
  // Promeia_MathSkill.json L201 targets group Frost (37 and 1037).
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/BuffGroupTemplateTb.json
  vortexExtension.ice.add(
    cmpEq(
      own.char.key,
      'Promeia',
      cmpGE(
        anomalyOrSupport,
        2,
        mappedStats.char.Promeia.ability.frostbiteExtension
      )
    )
  ),
  vortexExtension.physical.add(
    cmpEq(
      own.char.key,
      'Jane',
      gnawed.ifOn(mappedStats.char.Jane.core.flinch_extend_duration)
    )
  ),
]
const squad = { et: 'team', src: null, dst: null } as const
export const squadCorruptionExtension = vortexExtension.ether.withTag(squad).max

// Pheony_Talent_02 (L19822) and Kafka_MathSkill (L20297) target Self.
const phoenixBurn = cmpEq(
  own.char.key,
  'Phoenix',
  cmpGE(own.char.mindscape, 2, mappedStats.char.Phoenix.m2.burnDurationInc)
)
const kafkaShock = cmpEq(
  own.char.key,
  'Kafka',
  cmpGE(anomalyOrSupport, 2, mappedStats.char.Kafka.ability.shockExtension)
)

export function vortexRemaining(
  attribute: DisorderAttribute,
  baseDuration: number
) {
  const extension = vortexExtension.withTag({
    ...squad,
    attribute: attribute === 'frost' ? 'ice' : attribute,
  }).max
  const duration = sum(
    baseDuration,
    extension,
    attribute === 'fire'
      ? phoenixBurn
      : attribute === 'electric'
        ? kafkaShock
        : 0
  )
  const elapsed = vortexElapsed.withTag(squad).max
  return cmpGE(
    windsweptFirst.withTag(squad).max,
    1,
    duration,
    max(0, sum(duration, prod(-1, elapsed)))
  )
}
