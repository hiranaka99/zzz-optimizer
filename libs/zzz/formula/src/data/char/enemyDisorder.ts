import {
  dynTag,
  type NumNode,
  prod,
  tag,
} from '@genshin-optimizer/pando/engine'
import { enemyAnomalyDmgAttribute, enemyDisorderBase } from '../common/anomaly'
import { ofEnemyAnomalyBuilder } from '../common/anomalyBuilder'
import { anomalyDamage } from '../common/dmg'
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
 * Not confirmed in game: whether the hit's own attribute follows the consumed
 * Anomaly. It is assumed to, because the hit replays that Disorder.
 * @param fromBuilder The original Disorder uses the stats of whoever built the
 * Anomaly (`ofEnemyAnomalyBuilder`) instead of the Agent dealing the hit. That
 * Agent's flat DMG, bonuses to Disorder and `extra` still apply, see
 * `anomalyDamage`. Without it, the hit uses the stats of the Agent dealing it
 * even if a teammate built the Anomaly, which is still the case for Kafka's hits
 * (#549).
 * @param extra Buffs of the Agent dealing the hit that only apply to this hit
 */
export function enemyDisorderDmg(
  name: string,
  share: NumNode,
  {
    cond = 'infer',
    fromBuilder = false,
  }: Pick<FormulaArg, 'cond'> & { fromBuilder?: boolean } = {},
  ...extra: TagMapNodeEntries
): TagMapNodeEntries {
  const target = reader.name(name).withTag({
    et: 'display',
    qt: 'formula',
    q: 'anomalyDmg',
    damageType1: 'disorder',
  })
  const attribute = { attribute: enemyAnomalyDmgAttribute }
  return [
    ownBuff.listing.formulas.add(listingItem(target, cond)),
    ...(fromBuilder
      ? [
          target.add(
            dynTag(
              anomalyDamage(
                undefined,
                // Names the product, so the damage tooltip shows it as Base DMG
                tag(prod(share, enemyDisorderBase(ofEnemyAnomalyBuilder)), {
                  et: 'own',
                  qt: 'formula',
                  q: 'anomalyDmgBase',
                }),
                ofEnemyAnomalyBuilder
              ),
              attribute
            )
          ),
        ]
      : [
          target.add(dynTag(own.formula.anomalyDmg, attribute)),
          ownBuff.formula.anomalyDmgBase
            .name(name)
            .add(prod(share, enemyDisorderBase())),
        ]),
    ...extra.map(({ tag, value }) => ({ tag: { ...tag, name }, value })),
  ]
}
