import {
  cmpEq,
  cmpGE,
  max,
  type NumNode,
  prod,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { AttributeAnomalyKey } from '@genshin-optimizer/zzz/consts'
import {
  allBoolConditionals,
  allNumConditionals,
  allStatics,
  hitDmgMult,
  hitDmgPart,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  team,
  teamBuff,
} from '../util'

const { frostbite, windswept } = allBoolConditionals('anomaly')
export const { anomTimePassed } = allNumConditionals('anomaly', true, 0, 30)

// Windswept belongs to the enemy. Any squad member can set it, and older
// frames can have it enabled on several members at once.
const { windswept: memberWindswept } = allStatics('anomaly')
const squadWindswept = memberWindswept.withTag({
  et: 'team',
  src: null,
  dst: null,
}).max
export const ifWindswept = (bonus: NumNode) => cmpGE(squadWindswept, 1, bonus)

/** An Attribute Anomaly, with Miyabi's Frost apart from Freeze */
export type DisorderAttribute = AttributeAnomalyKey | 'frost'

/** The attribute of an anomaly's DMG: Frost deals Ice DMG */
export function anomalyDmgAttribute(
  attribute: DisorderAttribute
): AttributeAnomalyKey {
  return attribute === 'frost' ? 'ice' : attribute
}

/** Disorder multiplier gained per second of the anomaly left */
export const disorderTimeMultipliers: Record<DisorderAttribute, number> = {
  fire: 1, // 2 * 0.5
  electric: 1.25,
  ether: 1.25, // 2 * 0.625
  ice: 0.075,
  physical: 0.075,
  frost: 0.75,
  wind: 0, // Only for Polarity Disorder
}

/** Disorder and Vortex use the same rate but different durations. */
export function timedDisorderMult(
  attribute: DisorderAttribute,
  base: number,
  additional: NumNode,
  type: 'disorder' | 'vortex'
): NumNode {
  const duration = type === 'vortex' ? 30 : attribute === 'frost' ? 20 : 10
  const remaining = hitDmgPart(
    'remainingTime',
    max(0, sum(duration, prod(-1, anomTimePassed)))
  )
  const rate = hitDmgPart('perSecond', disorderTimeMultipliers[attribute])
  return hitDmgMult(
    sum(
      hitDmgPart('base', base),
      additional,
      type === 'vortex' ? prod(rate, remaining) : prod(remaining, rate)
    )
  )
}

/**
 * The Disorder base of an anomaly of `attribute`: its Disorder multiplier,
 * plus that attribute's bonus Disorder multipliers, plus the part for the
 * anomaly's time left, × the reader's ATK.
 *
 * The standard Disorder formula is this base; a hit that deals a share of
 * "the original Disorder DMG" reads it too.
 */
export function disorderBase(attribute: DisorderAttribute): NumNode {
  const isFrost = attribute === 'frost'
  const additional = own.final.addl_disorder_.with(
    'attribute',
    anomalyDmgAttribute(attribute)
  )
  const mult =
    attribute === 'wind'
      ? cmpEq(
          additional,
          0,
          hitDmgMult(1),
          hitDmgMult(sum(hitDmgPart('base', 1), additional))
        )
      : timedDisorderMult(attribute, isFrost ? 6 : 4.5, additional, 'disorder')
  return prod(mult, own.final.atk)
}

export default register(
  'anomaly',
  memberWindswept.add(windswept.ifOn(1)),
  registerBuff(
    'frostbite_crit_dmg_',
    teamBuff.combat.crit_dmg_.add(
      cmpGE(team.common.count.ice, 1, frostbite.ifOn(percent(0.1)))
    )
  ),
  registerBuff(
    'windswept_direct_dmg_',
    ownBuff.combat.direct_dmg_.add(
      cmpGE(team.common.count.wind, 1, ifWindswept(percent(0.1)))
    )
  )
)
