import {
  cmpEq,
  cmpGE,
  max,
  type NumNode,
  prod,
  sum,
} from '@genshin-optimizer/pando/engine'
import burnice from '@genshin-optimizer/zzz/stats/char/team/Burnice'
import jane from '@genshin-optimizer/zzz/stats/char/team/Jane'
import kafka from '@genshin-optimizer/zzz/stats/char/team/Kafka'
import phoenix from '@genshin-optimizer/zzz/stats/char/team/Phoenix'
import promeia from '@genshin-optimizer/zzz/stats/char/team/Promeia'
import rina from '@genshin-optimizer/zzz/stats/char/team/Rina'
import roxy from '@genshin-optimizer/zzz/stats/char/team/Roxy'
import { gnawed } from '../char/janeConditionals'
import {
  allBoolConditionals,
  allNumConditionals,
  allStatics,
  own,
  team,
} from '../util'
import type { DisorderAttribute } from './anomaly'

const { anomTimePassed } = allNumConditionals('anomaly', false, 0, 30)
const { vortexWindsweptFirst } = allBoolConditionals('anomaly')

// A single Vortex has the same clock from either member's target list.
const { vortexElapsed, windsweptFirst, vortexExtension, windsweptExtension } =
  allStatics('anomaly')
export const { corruptionExtension } = allStatics('Aria')
const { count } = team.common
const anomalyOrSupport = sum(
  count.withSpecialty('anomaly'),
  count.withSpecialty('support')
)
const burnExtensions = {
  Burnice: burnice.ability.duration_extension,
  Phoenix: phoenix.m2.burnDurationInc,
}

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
        burnExtensions.Burnice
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
        rina.ability.shocked_duration
      )
    )
  ),
  // The stat names Aria's sheet, so any member can read it once that sheet is
  // loaded, even in a squad without her. Take it from Aria only.
  vortexExtension.ether.add(
    cmpEq(own.char.key, 'Aria', corruptionExtension.sum)
  ),
  // Promeia_MathSkill.json L201 targets group Frost (37 and 1037).
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/BuffGroupTemplateTb.json
  vortexExtension.ice.add(
    cmpEq(
      own.char.key,
      'Promeia',
      cmpGE(anomalyOrSupport, 2, promeia.ability.frostbiteExtension)
    )
  ),
  vortexExtension.physical.add(
    cmpEq(own.char.key, 'Jane', gnawed.ifOn(jane.core.flinch_extend_duration))
  ),
  // Pryce is Roxy's internal name. Once her Additional Ability's check
  // succeeds (ByMathSkillSuccess, L245-L255), a squad modifier adds
  // AS_BuffAddDuration (20, AbilityConfig L19413) to buff group Wind
  // (L501-L515). Roxy is a Stun agent, so any qualifying specialty is
  // another squad member.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Pryce_MathSkill.json#L245-L255
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Pryce_MathSkill.json#L501-L515
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L19413
  windsweptExtension.add(
    cmpEq(
      own.char.key,
      'Roxy',
      cmpGE(
        sum(
          count.withSpecialty('attack'),
          count.withSpecialty('rupture'),
          count.withSpecialty('armorer')
        ),
        1,
        roxy.ability.windsweptDuration
      )
    )
  ),
]
export const squadTag = { et: 'team', src: null, dst: null } as const

/**
 * Windswept's duration (s) on the enemy. In CNPRODWin3.4.0 Wind is element
 * 204 and buff 8 (Wind_System). Their rows 10006, 20006 and 30006 in
 * MonsterElementAbnormalTemplateTb list 30000 in each trailing column, where
 * Burn and Shock list 10000 for their 10 s.
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/MonsterElementAbnormalTemplateTb.json#L148-L176
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/MonsterElementAbnormalTemplateTb.json#L438-L466
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/MonsterElementAbnormalTemplateTb.json#L728-L756
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/MonsterElementAbnormalTemplateTb.json#L32-L89
 *
 * Vortex always consumes the other Anomaly, so this length never changes
 * Vortex damage.
 */
const windsweptBaseDuration = 30
export const squadWindsweptDuration = sum(
  windsweptBaseDuration,
  windsweptExtension.withTag(squadTag).max
)

/**
 * Reads a stat from the squad member who built the Anomaly that a hit consumes
 * or replays, where that isn't the Agent dealing the hit. Don't wrap a sum or product: the
 * damage tooltip would name it after the hit.
 */
export type OfBuilder = (value: NumNode) => NumNode
/** The Agent dealing the hit built the Anomaly */
export const ownStats: OfBuilder = (value) => value

// Pheony_Talent_02 (L19822) and Kafka_MathSkill (L20297) target Self.
const phoenixBurn = cmpEq(
  own.char.key,
  'Phoenix',
  cmpGE(own.char.mindscape, 2, burnExtensions.Phoenix)
)
const kafkaShock = cmpEq(
  own.char.key,
  'Kafka',
  cmpGE(anomalyOrSupport, 2, kafka.ability.shockExtension)
)

/**
 * The consumed Anomaly's full duration (s) with every applicable extension.
 * Disorder and Vortex share it: #284 Run A measured ordinary Fire Disorder
 * counting Burnice's +3 s, matching Fire Vortex in #285. Only Burn was
 * measured. The other extensions change the Anomaly's duration the same way
 * in their skill text and ability configs, so Disorder is assumed to count
 * them too. Unconfirmed for Disorder: the Electric, Ice, Physical and Ether
 * extensions and the self-only Phoenix M2.
 * https://github.com/hiranaka99/zzz-optimizer/issues/284#issuecomment-7867987884
 */
function anomalyDuration(
  attribute: DisorderAttribute,
  baseDuration: number,
  ofBuilder: OfBuilder = ownStats
) {
  const extension = vortexExtension.withTag({
    ...squadTag,
    attribute: attribute === 'frost' ? 'ice' : attribute,
  }).max
  return sum(
    baseDuration,
    extension,
    attribute === 'fire'
      ? ofBuilder(phoenixBurn)
      : attribute === 'electric'
        ? ofBuilder(kafkaShock)
        : 0
  )
}

/**
 * `anomTimePassed` of the member that a team buff goes to. Use it in team buffs,
 * where `anomTimePassed` itself is the clock of the member giving the buff.
 */
export const recipientTimePassed = vortexElapsed.withTag({
  et: 'target',
  src: null,
}).sum

/**
 * Time left (s) on the Anomaly that Disorder consumes.
 * @param timePassed Whose clock to use, e.g. `recipientTimePassed`. The reader's
 * by default.
 * @param ofBuilder Whose Anomaly it is, for the extensions of one Agent alone
 * (Phoenix, Kafka). The reader's by default.
 */
export function disorderRemaining(
  attribute: DisorderAttribute,
  baseDuration: number,
  {
    timePassed = anomTimePassed,
    ofBuilder,
  }: { timePassed?: NumNode; ofBuilder?: OfBuilder } = {}
) {
  return max(
    0,
    sum(
      anomalyDuration(attribute, baseDuration, ofBuilder),
      prod(-1, timePassed)
    )
  )
}

export function vortexRemaining(
  attribute: DisorderAttribute,
  baseDuration: number
) {
  const duration = anomalyDuration(attribute, baseDuration)
  const elapsed = vortexElapsed.withTag(squadTag).max
  const remaining = max(0, sum(duration, prod(-1, elapsed)))
  return cmpGE(
    windsweptFirst.withTag(squadTag).max,
    1,
    duration,
    attribute === 'fire' ? burnTickSeconds(remaining, baseDuration) : remaining
  )
}

// ZZZ 3.4, Burn first. Run C distinguishes whole half-second ticks from
// continuous time and whole seconds. Exact tick ordering is unmeasured.
// https://github.com/hiranaka99/zzz-optimizer/issues/285#issuecomment-7867592577
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/BuffTemplateTb.json#L40-L75
function burnTickSeconds(remaining: NumNode, baseDuration: number) {
  const tick = 0.5
  const longestBurn = Object.values(burnExtensions).reduce(
    (duration, extension) => duration + extension,
    baseDuration
  )
  // Pando has no floor operation. Select the largest whole-tick duration
  // that fits, in seconds so the tooltip and per-second rate agree.
  let seconds: NumNode | number = 0
  for (let t = tick; t <= longestBurn; t += tick)
    seconds = cmpGE(remaining, t, t, seconds)
  return seconds
}
