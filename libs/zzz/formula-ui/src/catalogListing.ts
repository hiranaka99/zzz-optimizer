import type { Read } from '@genshin-optimizer/game-opt/engine'
import { type CharacterKey, isWengineKey } from '@genshin-optimizer/zzz/consts'
import type {
  Calculator,
  FormulaCatalogEntry,
  FormulaRef,
  Tag,
} from '@genshin-optimizer/zzz/formula'
import {
  formulaCatalog,
  isMember,
  listingJoinId,
  lookupFormulaRef,
  own,
  STAT_SHEET,
  sameFormula,
} from '@genshin-optimizer/zzz/formula'
import {
  allTalentSheetElementKey,
  type TalentSheetElementKey,
} from './char/consts'

export type CatalogJoinedRow = {
  entry: FormulaCatalogEntry
  reads: Map<string, Read<Tag>>
}

function buildListingJoinMap(reads: Read<Tag>[]): Map<string, Read<Tag>> {
  const map = new Map<string, Read<Tag>>()
  for (const read of reads) {
    map.set(listingJoinId(read.tag), read)
  }
  return map
}

/** Whether the build of `calc` lists a formula, such as its W-Engine's hit. */
export function listsFormula(
  calc: Calculator,
  tag: Parameters<typeof listingJoinId>[0]
): boolean {
  const id = listingJoinId(tag)
  return calc
    .listFormulas(own.listing.formulas)
    .some((read) => listingJoinId(read.tag) === id)
}

function joinEntryReads(
  entry: FormulaCatalogEntry,
  joinMap: Map<string, Read<Tag>>
): Map<string, Read<Tag>> {
  const reads = new Map<string, Read<Tag>>()
  for (const [dim, tag] of Object.entries(entry.dims)) {
    const read = joinMap.get(listingJoinId(tag))
    if (read) reads.set(dim, read)
  }
  return reads
}

function catalogEntriesForChar(charKey: CharacterKey): FormulaCatalogEntry[] {
  return [
    ...Object.values(formulaCatalog[STAT_SHEET] ?? {}),
    ...Object.values(formulaCatalog[charKey] ?? {}),
  ]
}

export function joinCatalogRows(
  charKey: CharacterKey,
  reads: Read<Tag>[]
): CatalogJoinedRow[] {
  const joinMap = buildListingJoinMap(reads)
  const rows: CatalogJoinedRow[] = []
  const entries = catalogEntriesForChar(charKey)
  // Only live W-Engine hits belong to this build, including imported targets.
  // A teammate's Abloom source also lists a hit with this member's stats.
  // Other teammate formulas, such as Zhao's heals, use the teammate's stats.
  const sheets = new Set(
    reads.flatMap(({ tag: { sheet, src } }) =>
      isWengineKey(sheet) ||
      (sheet && isMember(sheet) && sheet !== charKey && src === charKey)
        ? [sheet]
        : []
    )
  )
  for (const sheet of sheets)
    entries.push(...Object.values(formulaCatalog[sheet] ?? {}))
  for (const entry of entries) {
    const joined = joinEntryReads(entry, joinMap)
    if (!joined.size) continue
    rows.push({ entry, reads: joined })
  }
  return rows
}

/** Every formula that the build of `calc` lists for an Agent */
export const liveCatalogRows = (charKey: CharacterKey, calc: Calculator) =>
  joinCatalogRows(charKey, calc.listFormulas(own.listing.formulas))

function readWithTag(read: Read<Tag>, tag: Tag): Read<Tag> {
  if (typeof read.withTag !== 'function') {
    throw new Error(
      '[zzz-formula-ui] listing Read is missing withTag; expected a Pando Read'
    )
  }
  return read.withTag(tag)
}

/** Live listing Read for a validated ref, with overlays applied. */
export function listingReadForRef(
  ref: FormulaRef | undefined,
  rows: CatalogJoinedRow[]
): Read<Tag> | undefined {
  const looked = lookupFormulaRef(ref)
  if (!looked) return undefined
  const row = rows.find((r) => sameFormula(r.entry, looked.ref))
  const base = row?.reads.get(looked.ref.dim)
  if (!base) return undefined
  return readWithTag(base, looked.tag)
}

export function refFromJoinedRow(
  { entry, reads }: CatalogJoinedRow,
  dim = reads.keys().next().value
): FormulaRef | undefined {
  if (!dim) return undefined
  const nextBase: FormulaRef = {
    sheet: entry.sheet,
    name: entry.name,
    dim,
  }
  const liveAttribute = reads.get(dim)?.tag.attribute
  const next: FormulaRef =
    entry.overlays?.attribute && liveAttribute
      ? { ...nextBase, attribute: liveAttribute }
      : nextBase
  return lookupFormulaRef(next)?.ref
}

/**
 * A saved target's tag. An Abloom source's hit has the attribute of the member
 * who lists it, which the target doesn't store, so take the live hit's. A
 * target that lets the player choose an attribute keeps that choice, even none.
 */
export function withLiveAttribute(
  { entry, tag }: { entry: FormulaCatalogEntry; tag: Tag },
  attribute: Tag['attribute']
): Tag {
  return tag.attribute || entry.overlays?.attribute || !attribute
    ? tag
    : { ...tag, attribute }
}

function dimTagForDisplay(
  entry: FormulaCatalogEntry,
  dim: string,
  currentRef: FormulaRef | undefined,
  liveTag: Tag
): Tag {
  const looked = lookupFormulaRef(currentRef)
  return looked && sameFormula(looked.ref, entry) && looked.ref.dim === dim
    ? withLiveAttribute(looked, liveTag.attribute)
    : liveTag
}

export function dimReadForDisplay(
  { entry, reads }: CatalogJoinedRow,
  dim: string,
  currentRef?: FormulaRef
): { tag: Tag; read: Read<Tag> } | undefined {
  const read = reads.get(dim)
  if (!read) return undefined
  const tag = dimTagForDisplay(entry, dim, currentRef, read.tag)
  return {
    tag,
    read: tag === read.tag ? read : readWithTag(read, tag),
  }
}

export function groupJoinedRows(rows: CatalogJoinedRow[]): {
  statRows: CatalogJoinedRow[]
  otherRows: CatalogJoinedRow[]
  categorySections: Array<{
    category: TalentSheetElementKey
    rows: CatalogJoinedRow[]
  }>
} {
  const statRows: CatalogJoinedRow[] = []
  const otherRows: CatalogJoinedRow[] = []
  const byCategory = new Map<TalentSheetElementKey, CatalogJoinedRow[]>()

  for (const row of rows) {
    if (row.entry.sheet === STAT_SHEET) {
      statRows.push(row)
      continue
    }
    const skill = row.entry.skill
    if (skill) {
      const list = byCategory.get(skill) ?? []
      list.push(row)
      byCategory.set(skill, list)
    } else {
      otherRows.push(row)
    }
  }

  const categorySections = allTalentSheetElementKey
    .filter((category) => byCategory.has(category))
    .map((category) => ({
      category,
      rows: byCategory.get(category)!,
    }))

  return { statRows, otherRows, categorySections }
}
