import type { CompactCatalog } from './compactCatalog'
import type { CatalogOverlays, FormulaSheet } from './persistence'

type Rule = [dimensions: string[], overlays?: CatalogOverlays]
const firstPrefix = 'A'.charCodeAt(0)
type TargetIndex = {
  prefixes: string[]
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
    const rule: Rule = Array.isArray(template)
      ? [catalog.dimensions[template[0]]]
      : [Object.keys(template.dims)]
    if (!Array.isArray(template) && template.overlays)
      rule.push(template.overlays)
    const key = JSON.stringify(rule)
    const prior = ids.get(key)
    if (prior !== undefined) return prior
    ids.set(key, rules.length)
    return rules.push(rule) - 1
  })

  // Abbreviate repeated skill prefixes and generic target names. An empty
  // prefix is the lossless fallback for newly introduced naming conventions.
  const prefixes = [
    'BasicAttack',
    'DashAttack',
    'DodgeCounter',
    'SpecialAttack',
    'EXSpecialAttack',
    'ChainAttack',
    'Ultimate',
    'QuickAssist',
    'DefensiveAssist',
    'AssistFollowUp',
    'EvasiveAssist',
    'standardDmgInst',
    'anomalyDmgInst',
    'disorderDmgInst',
    'vortexDmgInst',
    'abloomDmgInst',
    'anomalyBuildupInst',
    'dazeInst',
    '',
  ]
  const sheets: TargetIndex['sheets'] = {}
  for (const sheet of Object.keys(catalog.sheets) as FormulaSheet[]) {
    const packed: Record<string, number | number[]> = {}
    for (const [name, id] of Object.entries(catalog.sheets[sheet]!)) {
      const i = prefixes.findIndex((prefix) => name.startsWith(prefix))
      const code = String.fromCharCode(firstPrefix + i)
      packed[code + name.slice(prefixes[i].length)] = id
    }
    sheets[sheet] = packed
  }
  return { prefixes, sheets, rules, ruleIds }
}

export function expandTargetIndex({
  prefixes,
  sheets,
  rules,
  ruleIds,
}: TargetIndex) {
  const names: TargetIndex['sheets'] = {}
  for (const sheet of Object.keys(sheets) as FormulaSheet[]) {
    Object.defineProperty(names, sheet, {
      enumerable: true,
      configurable: true,
      get() {
        const index = Object.create(null) as Record<string, number | number[]>
        for (const [key, id] of Object.entries(sheets[sheet]!))
          index[prefixes[key.charCodeAt(0) - firstPrefix] + key.slice(1)] = id
        Object.defineProperty(names, sheet, { value: index, enumerable: true })
        return index
      },
    })
  }
  function lookup(sheet: FormulaSheet, name: string) {
    const index = names[sheet]
    if (!index) return undefined
    let id = index[name]
    // Consecutive numbered hits are stored under the first hit in a run.
    // Preserve exact names for gaps, suffixes and non-canonical numbers.
    if (id === undefined) {
      const hit = /_([1-9]\d*)$/.exec(name)
      if (!hit || hit.index + hit[0].length !== name.length) return undefined
      const run = index[`${name.slice(0, hit.index)}_0`]
      if (!Array.isArray(run) || Number(hit[1]) >= run.length) return undefined
      id = run[Number(hit[1])]
    }
    return rules[ruleIds[Array.isArray(id) ? id[0] : id]]
  }
  return { sheets: names, lookup }
}
