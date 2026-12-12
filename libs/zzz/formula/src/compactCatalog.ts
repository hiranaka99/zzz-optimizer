import { abilityBaseName, parseAbilityHitFromName } from './formulaMeta'
import type {
  FormulaCatalog,
  FormulaCatalogEntry,
  FormulaSheet,
} from './formulaRef'

type Template = Pick<FormulaCatalogEntry, 'dims' | 'overlays' | 'skill'>
export type CompactCatalog = {
  templates: Template[]
  sheets: Partial<Record<FormulaSheet, Record<string, number>>>
}

// Hits routinely share the same dimensions, skill and tags across many agents.
// Intern that shape once, keeping the names in listing order within each sheet.
export function compactCatalog(catalog: FormulaCatalog): CompactCatalog {
  const templates: Template[] = []
  const ids = new Map<string, number>()
  const sheets: CompactCatalog['sheets'] = {}
  for (const entries of Object.values(catalog)) {
    for (const { sheet, name, dims, skill, overlays } of Object.values(
      entries
    )) {
      const template: Template = { dims: {} }
      if (skill) template.skill = skill
      if (overlays) template.overlays = overlays
      for (const [dim, tag] of Object.entries(dims)) {
        if (sheet === 'stat') template.dims[dim] = tag
        else {
          const { sheet: owner, name: hit, ...rest } = tag
          if (owner !== sheet || hit !== name)
            throw new Error('Mismatched catalog tag')
          template.dims[dim] = rest
        }
      }
      const key = JSON.stringify(template)
      let id = ids.get(key)
      if (id === undefined) {
        id = templates.push(template) - 1
        ids.set(key, id)
      }
      const index: Record<string, number> = (sheets[sheet] ??= {})
      index[name] = id
    }
  }
  return { templates, sheets }
}

// Restoring a saved target should only materialize the referenced sheet.
export function expandCatalog({
  templates,
  sheets,
}: CompactCatalog): FormulaCatalog {
  const result: FormulaCatalog = {}
  for (const sheet of Object.keys(sheets) as FormulaSheet[]) {
    Object.defineProperty(result, sheet, {
      enumerable: true,
      configurable: true,
      get() {
        const entries: Record<string, FormulaCatalogEntry> = {}
        for (const [name, id] of Object.entries(sheets[sheet]!)) {
          const template = templates[id]
          const entry: FormulaCatalogEntry = {
            sheet,
            name,
            ...template,
            dims: {},
          }
          for (const [dim, tag] of Object.entries(template.dims)) {
            entry.dims[dim] = sheet === 'stat' ? tag : { ...tag, sheet, name }
          }
          if (entry.skill)
            Object.assign(entry, parseAbilityHitFromName(abilityBaseName(name)))
          entries[name] = entry
        }
        Object.defineProperty(result, sheet, {
          value: entries,
          enumerable: true,
        })
        return entries
      },
    })
  }
  return result
}
