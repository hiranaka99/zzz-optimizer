import type { FormulaCatalog } from './formulaRef'
import { targetIndex } from './meta/targetIndex'
import { type FormulaRef, overlayFields, parseFormulaRef } from './persistence'

/** Validate a saved target without loading the calculator's tag templates. */
export function validateFormulaRef(
  raw: unknown,
  catalog?: FormulaCatalog
): FormulaRef | undefined {
  const parsed = parseFormulaRef(raw)
  if (!parsed) return undefined
  // These two Armorers originally saved their generic target as Standard DMG.
  if (
    (parsed.sheet === 'Claret' || parsed.sheet === 'Sunbringer') &&
    parsed.name === 'standardDmgInst' &&
    parsed.dim === 'standardDmg'
  ) {
    parsed.name = 'sharpDmgInst'
    parsed.dim = 'sharpDmg'
  }
  const { sheet, name, dim } = parsed
  if (catalog) {
    const entries = catalog[sheet]
    if (!entries || !Object.hasOwn(entries, name)) return undefined
    const entry = entries[name]
    if (!Object.hasOwn(entry.dims, dim)) return undefined
    return { sheet, name, dim, ...overlayFields(parsed, entry.overlays) }
  }
  const rule = targetIndex.lookup(sheet, name)
  if (!rule?.[0].includes(dim)) return undefined
  return { sheet, name, dim, ...overlayFields(parsed, rule[1]) }
}
