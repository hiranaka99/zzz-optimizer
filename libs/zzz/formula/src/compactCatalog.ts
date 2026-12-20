import type { Tag } from './data/util'
import { abilityBaseName, parseAbilityHitFromName } from './formulaMeta'
import type {
  FormulaCatalog,
  FormulaCatalogEntry,
  FormulaSheet,
} from './formulaRef'

type Template = Pick<FormulaCatalogEntry, 'dims' | 'overlays' | 'skill'>
type HitTemplate = [
  dimensions: number,
  tag: number,
  skill: NonNullable<Template['skill']>,
]
type SheetIndex = Record<string, number | number[]>
export type CompactCatalog = {
  dimensions: string[][]
  tags: Tag[]
  templates: (Template | HitTemplate)[]
  sheets: Partial<Record<FormulaSheet, SheetIndex>>
}

// Hits routinely share the same dimensions, skill and tags across many agents.
// Intern that shape once, keeping the names in listing order within each sheet.
export function compactCatalog(catalog: FormulaCatalog): CompactCatalog {
  const templates: CompactCatalog['templates'] = []
  const dimensions: string[][] = []
  const tags: Tag[] = []
  function intern<T>(values: T[]) {
    const indices = new Map<string, number>()
    return (value: T) => {
      const key = JSON.stringify(value)
      const index = indices.get(key)
      if (index !== undefined) return index
      indices.set(key, values.length)
      return values.push(value) - 1
    }
  }
  const dimensionId = intern(dimensions)
  const tagId = intern(tags)

  // Hits normally differ only in q across damage, daze and buildup.
  // Leave exceptions in full so future tag differences are never lost.
  function pack(template: Template): Template | HitTemplate {
    if (!template.skill || template.overlays) return template
    let common: Tag | undefined
    for (const [dim, { et, qt, q, ...rest }] of Object.entries(template.dims)) {
      if (et !== 'own' || qt !== 'formula' || q !== dim) return template
      if (common && JSON.stringify(common) !== JSON.stringify(rest))
        return template
      common = rest
    }
    return common
      ? [dimensionId(Object.keys(template.dims)), tagId(common), template.skill]
      : template
  }
  const ids = new Map<string, number>()
  const sheets: CompactCatalog['sheets'] = {}
  for (const entries of Object.values(catalog)) {
    let run: number[] | undefined
    let prefix = ''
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
        id = templates.push(pack(template)) - 1
        ids.set(key, id)
      }
      // Record consecutive numbered hits under their first name. A gap,
      // an aftershock or a different listing ends the run.
      const index: SheetIndex = (sheets[sheet] ??= {})
      if (run && name === prefix + run.length) {
        run.push(id)
      } else if (name.endsWith('_0')) {
        prefix = name.slice(0, -1)
        index[name] = run = [id]
      } else {
        run = undefined
        index[name] = id
      }
    }
  }
  return { dimensions, tags, templates, sheets }
}

// Restoring a saved target should only materialize the referenced sheet.
export function expandCatalog({
  dimensions,
  tags,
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
        function add(name: string, id: number) {
          const template = templates[id]
          if (Array.isArray(template)) {
            if (sheet === 'stat') throw new Error('Invalid stat template')
            const [layout, tag, skill] = template
            const dims: Record<string, Tag> = {}
            for (const q of dimensions[layout])
              dims[q] = {
                et: 'own',
                qt: 'formula',
                q,
                ...tags[tag],
                sheet,
                name,
              }
            entries[name] = {
              sheet,
              name,
              skill,
              dims,
              ...parseAbilityHitFromName(abilityBaseName(name)),
            }
            return
          }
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
        for (const [name, id] of Object.entries(sheets[sheet]!)) {
          if (Array.isArray(id))
            id.forEach((value, i) => add(name.slice(0, -1) + i, value))
          else add(name, id)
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
