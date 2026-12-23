import type {
  ConditionalDocument,
  Document,
  TagField,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { defaultEnemyAnomaly, type Tag } from '@genshin-optimizer/zzz/formula'
import * as anomalyMeta from '@genshin-optimizer/zzz/formula/meta/common/anomaly'
import type { ReactNode } from 'react'
import { TagDisplay } from '../components'
import { st } from '../util'
import { EnemyAnomalyBuilder } from './EnemyAnomalyBuilder'

const { contaminatedAttribute, enemyAnomaly } = anomalyMeta.conditionals

function tagDisplayField(tag: Tag): TagField {
  return { title: <TagDisplay tag={tag} />, fieldRef: tag }
}

/** Windswept's direct DMG bonus, as the Windswept toggles show it */
export const windsweptDirectDmgField = tagDisplayField(
  anomalyMeta.buffs.windswept_direct_dmg_.tag
)

/**
 * The shared Contaminated attribute choice, shown next to the Windswept
 * toggle. Unset (an older team, too) is None.
 */
export const contaminatedAttributeDocument: ConditionalDocument = {
  type: 'conditional',
  conditional: {
    label: (_, value) => {
      const attribute = contaminatedAttribute.list[value - 1]
      return st('contaminatedAttribute.label', {
        attribute: attribute
          ? `$t(attributes.${attribute})`
          : '$t(contaminatedAttribute.none)',
      })
    },
    metadata: contaminatedAttribute,
  },
}

/**
 * The shared Attribute Anomaly on the enemy, for the sheets whose hits deal a
 * share of its Disorder (`enemyDisorderDmg`). Unset (an older team, too) is
 * Electric.
 */
const enemyAnomalyDocument: ConditionalDocument = {
  type: 'conditional',
  conditional: {
    label: (_, value) => {
      const anomaly = enemyAnomaly.list[value - 1] ?? defaultEnemyAnomaly
      return st('enemyAnomaly.label', {
        anomaly:
          anomaly === 'genesisFlare'
            ? '$t(enemyAnomaly.genesisFlare)'
            : `$t(attributes.${anomaly})`,
      })
    },
    metadata: enemyAnomaly,
    unsetOption: defaultEnemyAnomaly,
  },
}

/**
 * An `enemyDisorderDmg` hit, under the Anomaly on the enemy that it follows
 * @param trigger The Agent dealing the hit, if it is `fromBuilder`. Also shows
 * who built the Anomaly
 */
export function enemyDisorderDocuments(
  title: ReactNode,
  tag: Tag,
  trigger?: CharacterKey
): Document[] {
  return [
    enemyAnomalyDocument,
    ...(trigger
      ? [
          {
            type: 'fields' as const,
            fields: [
              {
                title: st('enemyAnomalyBuilder.label'),
                fieldValue: <EnemyAnomalyBuilder trigger={trigger} />,
              },
            ],
          },
        ]
      : []),
    { type: 'fields', fields: [{ title, fieldRef: tag }] },
  ]
}

/** The Anomaly section's shared enemy states, as Optimize shows them */
export const anomalyDocuments: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: 'Frostbite',
      metadata: anomalyMeta.conditionals.frostbite,
      fields: [tagDisplayField(anomalyMeta.buffs.frostbite_crit_dmg_.tag)],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: 'Windswept',
      metadata: anomalyMeta.conditionals.windswept,
      fields: [windsweptDirectDmgField],
    },
  },
  contaminatedAttributeDocument,
]
