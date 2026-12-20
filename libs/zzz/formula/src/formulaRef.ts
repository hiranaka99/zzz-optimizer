import type { AttributeKey, SkillKey } from '@genshin-optimizer/zzz/consts'
import type { Tag } from './data/util'
import { stripCalcContextTag } from './hit'
import { formulaCatalog } from './meta/formulaCatalog'
import {
  type CatalogOverlays,
  type FormulaRef,
  type FormulaSheet,
  type OverlayInput,
  overlayFields,
  parseFormulaRef,
  type SpecificDmgTypeKey,
} from './persistence'

export {
  type CatalogOverlays,
  type FormulaRef,
  type FormulaSheet,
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
  return !!name && (genericDmgInstNames as readonly string[]).includes(name)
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

function catalogEntryForDim(
  ref: Pick<FormulaRef, 'sheet' | 'name'>,
  dim: string,
  catalog: FormulaCatalog
): FormulaCatalogEntry | undefined {
  const entries = catalog[ref.sheet]
  if (!entries || !Object.hasOwn(entries, ref.name)) return undefined
  const entry = entries[ref.name]
  return Object.hasOwn(entry.dims, dim) ? entry : undefined
}

function tagFromResolved(ref: FormulaRef, entry: FormulaCatalogEntry): Tag {
  const base = entry.dims[ref.dim]!
  return stripCalcContextTag({
    ...base,
    ...(ref.damageType1 ? { damageType1: ref.damageType1 } : {}),
    ...(ref.damageType2 ? { damageType2: ref.damageType2 } : {}),
    ...(ref.attribute ? { attribute: ref.attribute } : {}),
  })
}

function resolveFormulaRef(
  sheet: FormulaSheet,
  name: string,
  dim: string,
  overlays: OverlayInput,
  catalog: FormulaCatalog
): ResolvedFormulaRef | undefined {
  if (!name || !dim) return undefined
  const entry = catalogEntryForDim({ sheet, name }, dim, catalog)
  if (!entry) return undefined
  const ref: FormulaRef = {
    sheet,
    name,
    dim,
    ...overlayFields(overlays, entry.overlays),
  }
  return { ref, entry, tag: tagFromResolved(ref, entry) }
}

/** Catalog lookup for a trusted `FormulaRef`. */
export function lookupFormulaRef(
  ref: FormulaRef | undefined,
  catalog: FormulaCatalog = formulaCatalog
): ResolvedFormulaRef | undefined {
  if (!ref) return undefined
  return resolveFormulaRef(ref.sheet, ref.name, ref.dim, ref, catalog)
}

/** Persist sanitizer. LocalStorage / Zod JSON is `unknown` until this returns. */
export function validateFormulaRef(
  raw: unknown,
  catalog: FormulaCatalog = formulaCatalog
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
  return resolveFormulaRef(
    parsed.sheet,
    parsed.name,
    parsed.dim,
    parsed,
    catalog
  )?.ref
}

export function toTag(
  ref: FormulaRef | undefined,
  catalog: FormulaCatalog = formulaCatalog
): Tag | undefined {
  return lookupFormulaRef(ref, catalog)?.tag
}

export function withDamageType1(
  ref: FormulaRef,
  damageType1: SpecificDmgTypeKey | undefined,
  catalog: FormulaCatalog = formulaCatalog
): FormulaRef | undefined {
  const entry = catalogEntryForDim(ref, ref.dim, catalog)
  if (!entry) return undefined
  const { damageType1: _, ...rest } = ref
  if (!entry.overlays?.damageType1) return rest
  return damageType1 ? { ...rest, damageType1 } : rest
}

export function withDamageType2(
  ref: FormulaRef,
  aftershock: boolean,
  catalog: FormulaCatalog = formulaCatalog
): FormulaRef | undefined {
  const entry = catalogEntryForDim(ref, ref.dim, catalog)
  if (!entry) return undefined
  const { damageType2: _, ...rest } = ref
  if (!entry.overlays?.damageType2) return rest
  return aftershock ? { ...rest, damageType2: 'aftershock' } : rest
}

export function withAttribute(
  ref: FormulaRef,
  attribute: AttributeKey | undefined,
  catalog: FormulaCatalog = formulaCatalog
): FormulaRef | undefined {
  const entry = catalogEntryForDim(ref, ref.dim, catalog)
  if (!entry) return undefined
  const { attribute: _, ...rest } = ref
  if (!entry.overlays?.attribute) return rest
  return attribute ? { ...rest, attribute } : rest
}

export function withDim(
  ref: FormulaRef,
  dim: string,
  catalog: FormulaCatalog = formulaCatalog
): FormulaRef | undefined {
  if (!catalogEntryForDim(ref, dim, catalog)) return undefined
  return { ...ref, dim }
}
