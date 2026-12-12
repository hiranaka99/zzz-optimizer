import { cmpEq, cmpGE, max, prod, sum } from '@genshin-optimizer/pando/engine'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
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
const { vortexElapsed, windsweptFirst, burnExtension, shockExtension } =
  allStatics('anomaly')
const { count } = team.common
// CNPRODWin3.4.0, rev 21230404. Ability configuration overrides the defaults
// in the ability scripts. See char_{Burnice,Rina,Phoenix,Kafka}_gen.json and
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json
// Burnice_MathSkill (L6408) and Rina_MathSkill (L7947) apply to TeamAvatars.
export const vortexTiming = [
  vortexElapsed.add(anomTimePassed),
  windsweptFirst.add(vortexWindsweptFirst.ifOn(1)),
  burnExtension.add(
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
  shockExtension.add(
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
]
const squad = { et: 'team', src: null, dst: null } as const

// Pheony_Talent_02 (L19822) and Kafka_MathSkill (L20297) target Self.
const phoenixBurn = cmpEq(
  own.char.key,
  'Phoenix',
  cmpGE(own.char.mindscape, 2, mappedStats.char.Phoenix.m2.burnDurationInc)
)
const kafkaShock = cmpEq(
  own.char.key,
  'Kafka',
  cmpGE(
    sum(count.withSpecialty('anomaly'), count.withSpecialty('support')),
    2,
    mappedStats.char.Kafka.ability.shockExtension
  )
)

export function vortexRemaining(
  attribute: DisorderAttribute,
  baseDuration: number
) {
  const duration =
    attribute === 'fire'
      ? sum(baseDuration, burnExtension.withTag(squad).max, phoenixBurn)
      : attribute === 'electric'
        ? sum(baseDuration, shockExtension.withTag(squad).max, kafkaShock)
        : baseDuration
  const elapsed = vortexElapsed.withTag(squad).max
  return cmpGE(
    windsweptFirst.withTag(squad).max,
    1,
    duration,
    max(0, sum(duration, prod(-1, elapsed)))
  )
}
