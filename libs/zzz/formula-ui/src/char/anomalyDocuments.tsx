import type {
  ConditionalDocument,
  Document,
  TagField,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { anomalyMeta } from '@genshin-optimizer/zzz/formula'
import { TagDisplay } from '../components'
import { st } from '../sheetTranslate'

const { contaminatedAttribute } = anomalyMeta.conditionals

/**
 * Windswept's direct DMG bonus. It reaches direct Wind hits and, once
 * Contamination triggers, direct hits of that attribute (HakushinData
 * noun.json 3000010 and 3000011).
 */
export const windsweptDirectDmgField: TagField = {
  title: st('windsweptDirectDmg'),
  fieldRef: anomalyMeta.buffs.windswept_direct_dmg_.tag,
}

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

/** The Anomaly section's shared enemy states, as Optimize shows them */
export const anomalyDocuments: Document[] = [
  {
    type: 'conditional',
    conditional: {
      label: 'Frostbite',
      metadata: anomalyMeta.conditionals.frostbite,
      fields: [
        {
          title: <TagDisplay tag={anomalyMeta.buffs.frostbite_crit_dmg_.tag} />,
          fieldRef: anomalyMeta.buffs.frostbite_crit_dmg_.tag,
        },
      ],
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
