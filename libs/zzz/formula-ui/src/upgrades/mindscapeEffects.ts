import type {
  Conditional,
  Document,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { TeamConditional } from '@genshin-optimizer/zzz/db'
import { effectiveConditionals } from '@genshin-optimizer/zzz/formula'
import type { ICharacter } from '@genshin-optimizer/zzz/schema'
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
 * Mindscape and that are off, in the order of their sheet. Effects that already
 * do something for the Agent are left out, also if the Mindscape makes them
 * stronger. So are the shared states of the enemy, as they don't need the
 * Mindscape.
 * @param character Whose sheet is loaded, see `loadTeamSheets`
 */
export function unsetMindscapeEffects(
  {
    key,
    mindscape,
    potential,
  }: Pick<ICharacter, 'key' | 'mindscape' | 'potential'>,
  to: number,
  conditionals: readonly Pick<
    TeamConditional,
    'sheet' | 'condKey' | 'condValue'
  >[]
): Conditional['label'][] {
  const before = effectiveConditionals(key, { mindscape, potential })
  const after = effectiveConditionals(key, { mindscape: to, potential })
  const on = new Set(
    conditionals.flatMap(({ sheet, condKey, condValue }) =>
      sheet === key && condValue ? [condKey] : []
    )
  )
  /** Several counters can have one name. It is on if any of them is. */
  const names = new Map<Effect['label'], boolean>()
  const seen = new Set<string>()
  const documents = kitDocumentsForMindscape(charSheets[key], to)
  for (const { metadata, label } of documents.flatMap(documentEffects)) {
    const { sheet, name } = metadata
    const isNew = sheet === key && after.has(name) && !before.has(name)
    // A sheet can repeat an effect in several places.
    if (!isNew || seen.has(name)) continue
    seen.add(name)
    names.set(label, names.get(label) || on.has(name))
  }
  return [...names].flatMap(([label, isOn]) => (isOn ? [] : [label]))
}
