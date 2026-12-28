import type { CompactCatalog } from './compactCatalog'
import type { CatalogOverlays } from './persistence'

type Rule = [dimensions: string[], overlays?: CatalogOverlays]
export type TargetIndex = {
  sheets: CompactCatalog['sheets']
  rules: Rule[]
  ruleIds: number[]
}

// Keep the sheet/name index shared with the calculator. Checking a saved
// target only needs its legal dimensions and overlays, never its combat tags.
export function buildTargetIndex(catalog: CompactCatalog): TargetIndex {
  const rules: Rule[] = []
  const ids = new Map<string, number>()
  const ruleIds = catalog.templates.map((template) => {
    const rule: Rule =
      'tag' in template ? [template.dimensions] : [Object.keys(template.dims)]
    if ('overlays' in template && template.overlays)
      rule.push(template.overlays)
    const key = JSON.stringify(rule)
    const prior = ids.get(key)
    if (prior !== undefined) return prior
    ids.set(key, rules.length)
    return rules.push(rule) - 1
  })

  return { sheets: catalog.sheets, rules, ruleIds }
}
