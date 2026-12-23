import {
  cmpEq,
  constant,
  dynTag,
  type StrNode,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { allStatics, type TagMapNodeEntries } from '../util'
import {
  type ConsumedAnomaly,
  squadEnemyAnomaly,
  squadEnemyAnomalyBuilder,
} from './anomaly'
import { triggeredAnomaly } from './vortexAttribution'
import type { OfBuilder } from './vortexTiming'

/** Who built the Anomaly on the enemy, for hits that the reader triggers */
export const { enemyAnomalyBuilderKey } = allStatics('anomaly')

/** The squad members who build `anomaly`, the likeliest builder first */
export function anomalyBuilders(
  members: readonly CharacterKey[],
  anomaly: ConsumedAnomaly,
  trigger: CharacterKey
) {
  // Anomaly Agents build the most. Between equals, keep the trigger's own
  // Anomaly, then a fixed order: the squad order changes with the main Agent.
  const rank = (key: CharacterKey) =>
    (getCharacterMeta(key).specialty === 'anomaly' ? 0 : 2) +
    (key === trigger ? 0 : 1)
  return [...new Set(members)]
    .filter((key) => triggeredAnomaly(getCharacterMeta(key)) === anomaly)
    .map((key) => ({ key, id: Number(getCharacterMeta(key).id) }))
    .sort((a, b) => rank(a.key) - rank(b.key) || a.id - b.id)
}

/**
 * Finds who built the Anomaly on the enemy (`enemyAnomaly`) for hits that each
 * member triggers: the player's choice if they build that Anomaly, or the
 * likeliest member. If nobody in the squad builds it, the trigger's stats stand
 * in.
 */
export function anomalyBuilderTeamData(
  members: readonly CharacterKey[]
): TagMapNodeEntries {
  const anomalies = new Set(
    members.flatMap((key) => triggeredAnomaly(getCharacterMeta(key)) ?? [])
  )
  return members.map((trigger) =>
    enemyAnomalyBuilderKey.withTag({ src: trigger }).add(
      [...anomalies].reduce<StrNode>((other, anomaly) => {
        const [likeliest, ...others] = anomalyBuilders(
          members,
          anomaly,
          trigger
        )
        const builder = others.reduce<StrNode>(
          (other, { key, id }) =>
            cmpEq(squadEnemyAnomalyBuilder, id, key, other),
          constant(likeliest.key)
        )
        return cmpEq(squadEnemyAnomaly, anomaly, builder, other)
      }, constant(trigger))
    )
  )
}

/** Reads a value from who built the Anomaly on the enemy */
export const ofEnemyAnomalyBuilder: OfBuilder = (value) =>
  dynTag(value, { src: enemyAnomalyBuilderKey })
