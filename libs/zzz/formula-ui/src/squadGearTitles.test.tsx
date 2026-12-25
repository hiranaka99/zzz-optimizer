import { isTagField, type TagField } from '@genshin-optimizer/game-opt/sheet-ui'
import { allDiscSetKeys, allWengineKeys } from '@genshin-optimizer/zzz/consts'
import {
  loadedSheetEntries,
  type Sheet,
  type Tag,
} from '@genshin-optimizer/zzz/formula'
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { fieldsFromDocument } from './teammate/teamBuffDocuments'
import {
  charSheets,
  loadedDiscs,
  loadTeamSheets,
  wengineUiSheets,
} from './teamSheets'

beforeAll(async () => {
  await loadTeamSheets(['Nicole'], allWengineKeys)
}, 30000)
afterEach(cleanup)

type GearRow = {
  sheet: Sheet
  field: TagField
  et: Tag['et']
}

function entryTypesByBuffName(sheet: Sheet): Map<string, Set<Tag['et']>> {
  const entries = loadedSheetEntries(sheet) ?? []
  const displayByName = new Map<string, typeof entries>()
  const applied: typeof entries = []
  for (const entry of entries) {
    if (entry.tag.sheet !== sheet) continue
    if (entry.tag.et === 'display' && entry.tag.name) {
      const list = displayByName.get(entry.tag.name) ?? []
      list.push(entry)
      displayByName.set(entry.tag.name, list)
    } else if (
      entry.tag.et !== 'display' &&
      entry.tag.qt !== 'listing' &&
      entry.tag.qt !== 'stackIn'
    ) {
      applied.push(entry)
    }
  }
  const result = new Map<string, Set<Tag['et']>>()
  for (const [name, displays] of displayByName) {
    const ets = new Set<Tag['et']>()
    for (const display of displays) {
      const displayVal = unwrap(display.value)
      for (const entry of applied) {
        if (
          entry.tag.qt === display.tag.qt &&
          entry.tag.q === display.tag.q &&
          entry.tag.attribute === display.tag.attribute &&
          sameNode(displayVal, unwrap(entry.value))
        )
          ets.add(entry.tag.et)
      }
    }
    if (ets.size) result.set(name, ets)
  }
  return result
}

function unwrap(node: { op: string; x?: readonly unknown[] }): unknown {
  let current = node
  while (current.op === 'tag' && current.x?.[0])
    current = current.x[0] as { op: string; x?: readonly unknown[] }
  return current
}

function sameNode(a: unknown, b: unknown): boolean {
  if (a === b) return true
  const left = a as { op?: string; ex?: unknown; tag?: Tag }
  const right = b as { op?: string; ex?: unknown; tag?: Tag }
  if (left.op !== 'read' || right.op !== 'read' || left.ex !== right.ex)
    return false
  const keys = new Set([
    ...Object.keys(left.tag ?? {}),
    ...Object.keys(right.tag ?? {}),
  ])
  for (const key of keys) {
    if (key === 'sheet') continue
    if (left.tag?.[key] !== right.tag?.[key]) return false
  }
  return true
}

function collectGearRows(): GearRow[] {
  const rows: GearRow[] = []
  const discs = loadedDiscs['disc']
  if (discs)
    for (const key of allDiscSetKeys) {
      const sheet = discs[key]
      if (!sheet) continue
      const ets = entryTypesByBuffName(key)
      for (const section of Object.values(sheet)) {
        for (const doc of section.documents) {
          for (const field of fieldsFromDocument(doc)) {
            if (!isTagField(field) || !field.fieldRef['name']) continue
            const matched = ets.get(field.fieldRef['name'])
            if (matched?.size === 1)
              rows.push({ sheet: key, field, et: [...matched][0] })
          }
        }
      }
    }
  for (const key of allWengineKeys) {
    const sheet = wengineUiSheets[key]
    if (!sheet) continue
    const ets = entryTypesByBuffName(key)
    for (const doc of sheet.documents) {
      for (const field of fieldsFromDocument(doc)) {
        if (!isTagField(field) || !field.fieldRef['name']) continue
        const matched = ets.get(field.fieldRef['name'])
        if (matched?.size === 1)
          rows.push({ sheet: key, field, et: [...matched][0] })
      }
    }
  }
  return rows
}

function titleOf(field: TagField): string {
  const { container } = render(<span>{field.title}</span>)
  const text = container.textContent?.replace(/\s+/g, ' ').trim() ?? ''
  cleanup()
  return text
}

describe('gear sheet buff row titles name their target scope', () => {
  it('prefixes every squad-wide gear buff with Squad without duplicating it', () => {
    const teamRows = collectGearRows().filter(({ et }) => et === 'teamBuff')
    expect(teamRows.length).toBeGreaterThanOrEqual(37)
    const bad = teamRows
      .map(({ sheet, field }) => ({
        sheet,
        name: field.fieldRef['name'],
        title: titleOf(field),
      }))
      .filter(
        ({ title }) =>
          !/^Squad /.test(title) || /\bSquad\s+Squad\b/i.test(title)
      )
    expect(bad).toEqual([])
  })

  it('names other squad members on teammate-only gear buffs', () => {
    const otherRows = collectGearRows().filter(({ et }) => et === 'notOwnBuff')
    expect(otherRows.length).toBeGreaterThanOrEqual(1)
    const bad = otherRows
      .map(({ sheet, field }) => ({
        sheet,
        name: field.fieldRef['name'],
        title: titleOf(field),
      }))
      .filter(({ title }) => !/^Other squad members’ /.test(title))
    expect(bad).toEqual([])
  })

  it('keeps wearer-only gear buffs free of a Squad prefix', () => {
    const ownRows = collectGearRows().filter(({ et }) => et === 'own')
    expect(ownRows.length).toBeGreaterThan(100)
    const bad = ownRows
      .map(({ sheet, field }) => ({
        sheet,
        name: field.fieldRef['name'],
        title: titleOf(field),
      }))
      .filter(({ title }) => /^(Squad|Other squad members)\b/i.test(title))
    expect(bad).toEqual([])
  })

  it('keeps enemy-debuff gear rows enemy-scoped without a Squad prefix', () => {
    const enemyRows = collectGearRows().filter(({ et }) => et === 'enemyDeBuff')
    expect(enemyRows.length).toBeGreaterThanOrEqual(2)
    const bad = enemyRows
      .map(({ sheet, field }) => ({
        sheet,
        name: field.fieldRef['name'],
        title: titleOf(field),
      }))
      .filter(({ title }) => !/^Enemy /.test(title) || /^Squad /i.test(title))
    expect(bad).toEqual([])
  })

  it('leaves character sheet auto-titled teamBuff rows unchanged', () => {
    const nicole = charSheets['Nicole']
    expect(nicole).toBeDefined()
    const fields = Object.values(nicole!)
      .flatMap((section) => section.documents)
      .flatMap(fieldsFromDocument)
      .filter(isTagField)
    const etherDmg = fields.find(
      (f) => f.fieldRef['name'] === 'ability_ether_dmg_'
    )
    expect(etherDmg).toBeDefined()
    expect(titleOf(etherDmg!)).toBe('Ether DMG Bonus')
  })
})
