import {
  cmpGE,
  constant,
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
  return prod(
    sum(
      percent(isFrost ? 6 : attribute === 'wind' ? 1 : 4.5),
      own.final.addl_disorder_.with(
        'attribute',
        anomalyDmgAttribute(attribute)
      ),
      prod(
        attribute === 'wind'
          ? percent(1)
          : max(
              0,
              sum(
                constant(isFrost ? 20 : 10),
                prod(constant(-1), anomTimePassed)
              )
            ),
        percent(disorderTimeMultipliers[attribute])
      )
    ),
    own.final.atk
  )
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
