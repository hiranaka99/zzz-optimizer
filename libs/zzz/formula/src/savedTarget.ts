import { targetIndex } from './meta/targetIndex'
import { type FormulaRef, overlayFields, parseFormulaRef } from './persistence'

/** Validate a saved target without loading the calculator's tag templates. */
export function validateFormulaRef(raw: unknown): FormulaRef | undefined {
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
  const entries = targetIndex.sheets[sheet]
  if (!entries || !Object.hasOwn(entries, name)) return undefined
  const ruleId = targetIndex.ruleIds[entries[name]]
  const [dimensions, overlays] = targetIndex.rules[ruleId]
  if (!dimensions.includes(dim)) return undefined
  return { sheet, name, dim, ...overlayFields(parsed, overlays) }
}
