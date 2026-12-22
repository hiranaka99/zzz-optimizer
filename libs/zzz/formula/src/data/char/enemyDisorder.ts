import { dynTag, type NumNode, prod } from '@genshin-optimizer/pando/engine'
import { enemyAnomalyDmgAttribute, enemyDisorderBase } from '../common/anomaly'
import {
  type FormulaArg,
  listingItem,
  own,
  ownBuff,
  reader,
  type TagMapNodeEntries,
} from '../util'

/**
 * A hit that deals `share` of the original Disorder DMG of the Attribute
 * Anomaly on the enemy (the shared `enemyAnomaly` setting), such as Polarity
 * Disorder. It counts as Disorder DMG.
 *
 * One target is listed, without an attribute, so saved targets follow the
 * setting. The whole hit resolves under the chosen Anomaly's DMG attribute,
 * so its RES and every attribute-scoped bonus are read for that attribute.
 *
 * Not confirmed in game:
 * 1. Whether the hit's own attribute follows the consumed Anomaly. It is
 *    assumed to, because the hit replays that Disorder.
 * 2. Whose stats the original Disorder uses when a teammate built the
 *    Anomaly. The stats of the agent dealing the hit are used.
 * @param extra Buffs that only apply to this hit
 */
export function enemyDisorderDmg(
  name: string,
  share: NumNode,
  { cond = 'infer' }: Pick<FormulaArg, 'cond'> = {},
  ...extra: TagMapNodeEntries
): TagMapNodeEntries {
  const target = reader.name(name).withTag({
    et: 'display',
    qt: 'formula',
    q: 'anomalyDmg',
    damageType1: 'disorder',
  })
  return [
    ownBuff.listing.formulas.add(listingItem(target, cond)),
    target.add(
      dynTag(own.formula.anomalyDmg, { attribute: enemyAnomalyDmgAttribute })
    ),
    ownBuff.formula.anomalyDmgBase
      .name(name)
      .add(prod(share, enemyDisorderBase)),
    ...extra.map(({ tag, value }) => ({ tag: { ...tag, name }, value })),
  ]
}
