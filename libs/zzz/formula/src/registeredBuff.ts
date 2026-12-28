import type { AnyNode } from '@genshin-optimizer/pando/engine'
import { loadedSheetEntries } from './data/runtime'
import {
  type EntryType,
  givenName,
  isSameTag,
  type Sheet,
  type Tag,
  type TagMapNodeEntry,
} from './data/util'

function buffsBySheet(matches: (entry: TagMapNodeEntry) => boolean) {
  const cache = new Map<Sheet, TagMapNodeEntry[]>()
  return (sheet: Sheet) => {
    const cached = cache.get(sheet)
    if (cached) return cached
    const entries = loadedSheetEntries(sheet)
    if (!entries) return []
    const buffs = entries.filter(
      (entry) => entry.tag.sheet === sheet && matches(entry)
    )
    cache.set(sheet, buffs)
    return buffs
  }
}

const listedBuffs = buffsBySheet(({ tag }) => tag.et === 'display')
const appliedBuffs = buffsBySheet(
  ({ tag, value }) =>
    tag.et !== 'display' &&
    tag.qt !== 'listing' &&
    tag.qt !== 'stackIn' &&
    value.op !== 'reread'
)

/**
 * The entry type (`own`, `teamBuff`, `notOwnBuff`, `enemyDeBuff`, …) under
 * which a listed buff applies on its sheet, if the sheet is loaded.
 */
export function registeredBuffEntryType(tag: Tag): EntryType | undefined {
  const { sheet, name } = tag
  if (!sheet || !name || tag.et !== 'display') return undefined
  const display = listedBuffs(sheet).find(
    (buff) =>
      buff.tag.name === name &&
      isSameTag(buff.tag, tag, ['et', 'sheet', 'name', 'src', 'dst', 'preset'])
  )
  if (!display) return undefined
  const entry = appliedBuffs(sheet).find(
    (buff) =>
      (isSameTag(display.tag, buff.tag, ['et', 'sheet', 'name']) &&
        sameValue(display.value as AnyNode, buff.value as AnyNode)) ||
      givenName(buff.tag, buff.value as AnyNode) === name
  )
  return entry?.tag.et
}

/**
 * The name an entry's buff has on its sheet, given the entry a calculator
 * gathered. Undefined for what the sheet doesn't list, such as base stats.
 *
 * The listed copy of a buff has the same value, but one value can also be
 * given to several stats or damage types, so its tag has to match too. A buff
 * that is applied differently from how it is listed needs `namedEntries`.
 */
export function registeredBuffName({
  tag,
  value,
}: {
  tag: Tag
  value: AnyNode
}): string | undefined {
  const { sheet } = tag
  if (!sheet) return undefined
  const copy = listedBuffs(sheet).find(
    (buff) =>
      // A buff given to a single hit also has the name of that hit.
      isSameTag(buff.tag, tag, ['et', 'sheet', 'name']) &&
      sameValue(buff.value as AnyNode, value)
  )
  return copy?.tag.name ?? givenName(tag, value)
}

/** `registerEquipment` wraps each copy of a value, or a copy of a read. */
function sameValue(a: AnyNode, b: AnyNode): boolean {
  a = untagged(a)
  b = untagged(b)
  if (a === b) return true
  return (
    a.op === 'read' &&
    b.op === 'read' &&
    a.ex === b.ex &&
    isSameTag(a.tag, b.tag, ['sheet'])
  )
}

function untagged(node: AnyNode): AnyNode {
  while (node.op === 'tag') node = node.x[0]!
  return node
}
