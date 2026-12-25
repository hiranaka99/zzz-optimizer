import type {
  Conditional,
  Document,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { TeamConditional } from '@genshin-optimizer/zzz/db'
import { isMindscapeGatedBuff } from '@genshin-optimizer/zzz/formula'
import { kitDocumentsForMindscape } from '../teammate/teamBuffDocuments'
import { charSheets } from '../teamSheets'

type Effect = Pick<Conditional, 'metadata' | 'label'>

/** What the player can set in a document */
function documentEffects(document: Document): Effect[] {
  if (document.type === 'conditional') return [document.conditional]
  if (document.type !== 'fields') return []
  return document.fields.flatMap((field) =>
    'metadata' in field && field.metadata
      ? [{ metadata: field.metadata, label: field.title }]
      : []
  )
}

/**
 * The names of the conditional effects that an Agent gets with a higher
 * Mindscape and that are off, in the order of their sheet. Effects that the
 * Agent already has are left out, also if the Mindscape makes them stronger.
 * So are the shared states of the enemy, as they don't need the Mindscape.
 * @param key Whose sheet is loaded, see `loadTeamSheets`
 */
export function unsetMindscapeEffects(
  key: CharacterKey,
  from: number,
  to: number,
  conditionals: readonly Pick<
    TeamConditional,
    'sheet' | 'condKey' | 'condValue'
  >[]
): Conditional['label'][] {
  const effects = (mindscape: number) =>
    kitDocumentsForMindscape(charSheets[key], mindscape)
      .flatMap(documentEffects)
      .filter(
        ({ metadata: { sheet, name } }) =>
          sheet === key && !isMindscapeGatedBuff(name, mindscape)
      )
  const known = new Set(effects(from).map(({ metadata }) => metadata.name))
  const on = new Set(
    conditionals.flatMap(({ sheet, condKey, condValue }) =>
      sheet === key && condValue ? [condKey] : []
    )
  )
  /** Several counters can have one name. It is on if any of them is. */
  const names = new Map<Effect['label'], boolean>()
  for (const { metadata, label } of effects(to)) {
    if (known.has(metadata.name)) continue
    known.add(metadata.name)
    names.set(label, names.get(label) || on.has(metadata.name))
  }
  return [...names].flatMap(([label, isOn]) => (isOn ? [] : [label]))
}
