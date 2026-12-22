import type { AnyNode } from '@genshin-optimizer/pando/engine'
import { loadedSheetEntries } from './data/runtime'
import type { Sheet, Tag, TagMapNodeEntry } from './data/util'

/** What `registerBuff` made for listings: each buff's tag with its name. */
const listed = new Map<Sheet, TagMapNodeEntry[]>()
function listedBuffs(sheet: Sheet) {
  let buffs = listed.get(sheet)
  if (!buffs) {
    const entries = loadedSheetEntries(sheet)
    if (!entries) return []
    buffs = entries.filter(
      ({ tag }) => tag.et === 'display' && tag.sheet === sheet
    )
    listed.set(sheet, buffs)
  }
  return buffs
}

/**
 * The name an entry's buff has on its sheet, given the entry a calculator
 * gathered. Undefined for what the sheet doesn't list, such as base stats.
 *
 * The listed copy of a buff has the same value, but one value can also be
 * given to several stats or damage types, so its tag has to match too.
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
  return listedBuffs(sheet).find(
    (buff) =>
      // A buff given to a single hit also has the name of that hit.
      sameTag(buff.tag, tag, ['et', 'sheet', 'name']) &&
      sameValue(buff.value as AnyNode, value)
  )?.tag.name as string | undefined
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
    sameTag(a.tag, b.tag, ['sheet'])
  )
}

function untagged(node: AnyNode): AnyNode {
  while (node.op === 'tag') node = node.x[0]!
  return node
}

function sameTag(a: Tag, b: Tag, ignored: readonly string[]) {
  return Object.keys({ ...a, ...b }).every(
    (key) => ignored.includes(key) || a[key] === b[key]
  )
}
