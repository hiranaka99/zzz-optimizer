import { isIn } from '@genshin-optimizer/common/util'
import type { SkillKey } from '@genshin-optimizer/zzz/consts'
import type { Tag } from './data/util'
import { formulaCatalog } from './meta/formulaCatalog'
import {
  type CatalogOverlays,
  type FormulaRef,
  type FormulaSheet,
  overlayFields,
} from './persistence'

export {
  type CatalogOverlays,
  type FormulaRef,
  type FormulaSheet,
  isDamageRef,
  isFormulaSheet,
  type SpecificDmgTypeKey,
  STAT_SHEET,
  specificDmgTypeKeys,
} from './persistence'

export const genericDmgInstNames = [
  'standardDmgInst',
  'sheerDmgInst',
  'sharpDmgInst',
] as const
export type GenericDmgInstName = (typeof genericDmgInstNames)[number]

export function isGenericDmgInstName(
  name: string | null | undefined
): name is GenericDmgInstName {
  return isIn(genericDmgInstNames, name)
}

export type FormulaCatalogEntry = {
  sheet: FormulaSheet
  name: string
  dims: Record<string, Tag>
  overlays?: CatalogOverlays
  skill?: SkillKey
  abilityKey?: string
  hitIndex?: string
}

export type FormulaCatalog = Partial<
  Record<FormulaSheet, Record<string, FormulaCatalogEntry>>
>

export type ResolvedFormulaRef = {
  ref: FormulaRef
  entry: FormulaCatalogEntry
  tag: Tag
}

/** Join key for catalog dim tags vs live listFormulas Reads. Ignores overlay cats. */
export function listingJoinId(tag: {
  sheet?: string | null
  name?: string | null
  q?: string | null
  qt?: string | null
}): string {
  return `${tag.sheet ?? ''}:${tag.name ?? ''}:${tag.q ?? ''}:${tag.qt ?? ''}`
}

/** Catalog identity: same `(sheet, name)`. Ignores dim and overlays. */
export function sameFormula(
  a: Pick<FormulaRef, 'sheet' | 'name'> | undefined,
  b: Pick<FormulaRef, 'sheet' | 'name'> | undefined
): boolean {
  return !!a && !!b && a.sheet === b.sheet && a.name === b.name
}

function catalogEntryForDim(ref: FormulaRef, dim = ref.dim) {
  const entries = formulaCatalog[ref.sheet]
  if (!entries || !Object.hasOwn(entries, ref.name)) return undefined
  const entry = entries[ref.name]
  return Object.hasOwn(entry.dims, dim) ? entry : undefined
}

/** Catalog lookup for a trusted `FormulaRef`. */
export function lookupFormulaRef(
  ref: FormulaRef | undefined
): ResolvedFormulaRef | undefined {
  if (!ref) return undefined
  const entry = catalogEntryForDim(ref)
  if (!entry) return undefined
  const { sheet, name, dim } = ref
  const overlays = overlayFields(ref, entry.overlays)
  return {
    ref: { sheet, name, dim, ...overlays },
    entry,
    tag: { ...entry.dims[dim], ...overlays },
  }
}

export { validateFormulaRef } from './savedTarget'

export function toTag(ref: FormulaRef | undefined): Tag | undefined {
  return lookupFormulaRef(ref)?.tag
}

export function withOverlay<K extends keyof CatalogOverlays>(
  ref: FormulaRef,
  key: K,
  value: FormulaRef[K]
): FormulaRef | undefined {
  const entry = catalogEntryForDim(ref)
  if (!entry) return undefined
  const next = { ...ref }
  if (value && entry.overlays?.[key]) next[key] = value
  else delete next[key]
  return next
}

export function withDim(ref: FormulaRef, dim: string): FormulaRef | undefined {
  return catalogEntryForDim(ref, dim) ? { ...ref, dim } : undefined
}
