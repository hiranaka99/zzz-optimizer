import type { Tag } from './data/util'
import { abilityBaseName, parseAbilityHitFromName } from './formulaMeta'
import type {
  FormulaCatalog,
  FormulaCatalogEntry,
  FormulaSheet,
} from './formulaRef'

type Template = Pick<FormulaCatalogEntry, 'dims' | 'overlays' | 'skill'>
type HitTemplate = {
  dimensions: string[]
  tag: Tag
  skill: NonNullable<Template['skill']>
}
export type CompactCatalog = {
  templates: (Template | HitTemplate)[]
  sheets: Partial<Record<FormulaSheet, Record<string, number>>>
}

// Hits normally differ only in q across damage, daze and buildup.
// Leave exceptions in full so future tag differences are never lost.
function shareHitTag(template: Template): Template | HitTemplate {
  if (!template.skill || template.overlays) return template
  let common: Tag | undefined
  for (const [dim, { et, qt, q, ...rest }] of Object.entries(template.dims)) {
    if (et !== 'own' || qt !== 'formula' || q !== dim) return template
    if (common && JSON.stringify(common) !== JSON.stringify(rest))
      return template
    common = rest
  }
  return common
    ? {
        dimensions: Object.keys(template.dims),
        tag: common,
        skill: template.skill,
      }
    : template
}

// Hits routinely share the same dimensions, skill and tags across many agents.
// Intern that shape once, keeping the names in listing order within each sheet.
export function compactCatalog(catalog: FormulaCatalog): CompactCatalog {
  const templates: CompactCatalog['templates'] = []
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
        id = templates.push(shareHitTag(template)) - 1
        ids.set(key, id)
      }
      const index = (sheets[sheet] ??= {})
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
          const entry: FormulaCatalogEntry = { sheet, name, dims: {} }
          if ('tag' in template) {
            if (sheet === 'stat') throw new Error('Invalid stat template')
            for (const q of template.dimensions)
              entry.dims[q] = {
                et: 'own',
                qt: 'formula',
                q,
                ...template.tag,
                sheet,
                name,
              }
          } else {
            for (const [dim, tag] of Object.entries(template.dims))
              entry.dims[dim] = sheet === 'stat' ? tag : { ...tag, sheet, name }
            if (template.overlays) entry.overlays = template.overlays
          }
          if (template.skill) {
            entry.skill = template.skill
            Object.assign(entry, parseAbilityHitFromName(abilityBaseName(name)))
          }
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
