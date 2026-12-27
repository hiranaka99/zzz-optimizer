import { isTagField, type TagField } from '@genshin-optimizer/game-opt/sheet-ui'
import { allDiscSetKeys, allWengineKeys } from '@genshin-optimizer/zzz/consts'
import { registeredBuffEntryType } from '@genshin-optimizer/zzz/formula'
import { cleanup, render } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'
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

function gearRows() {
  const sections = [
    ...allDiscSetKeys.flatMap((key) => Object.values(loadedDiscs.disc![key]!)),
    ...allWengineKeys.map((key) => wengineUiSheets[key]!),
  ]
  return sections
    .flatMap((section) => section.documents)
    .flatMap(fieldsFromDocument)
    .filter(isTagField)
    .filter(({ fieldRef }) => fieldRef.et === 'display')
}

function titleOf(field: TagField): string {
  const { container } = render(<span>{field.title}</span>)
  const text = container.textContent?.replace(/\s+/g, ' ').trim() ?? ''
  cleanup()
  return text
}

describe('gear sheet buff row titles name their target scope', () => {
  it.each([
    ['teamBuff', 37, /^Squad /],
    ['notOwnBuff', 1, /^Other squad members’ /],
    ['own', 101, /^(?!(Squad|Other squad members)\b)/i],
    ['enemyDeBuff', 2, /^Enemy /],
  ] as const)('uses the right prefix for %s rows', (scope, minimum, prefix) => {
    const rows = gearRows().filter(
      ({ fieldRef }) => registeredBuffEntryType(fieldRef) === scope
    )
    expect(rows.length).toBeGreaterThanOrEqual(minimum)
    for (const field of rows) {
      const { sheet, name } = field.fieldRef
      const title = titleOf(field)
      expect(title, `${sheet}:${name}`).toMatch(prefix)
      expect(title).not.toMatch(/\bSquad\s+Squad\b/i)
    }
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
