import { ownBuff } from '@genshin-optimizer/zzz/formula'
import { expect, it } from 'vitest'
import { renderSheet, setupSheets } from './sheetTestUtils'

const key = 'Promeia'

setupSheets(key)

// ZZZ 3.4 text, HakushinData c89ce79, character/1541.json#L1623 and #L1733
it('shows the bonuses from initial Anomaly Mastery and from Mindscape 2', () => {
  const view = renderSheet(key, {
    mindscape: 2,
    // 148 at Core F, so 12 points over 150
    member: [ownBuff.initial.anomMas.add(14)],
  })
  const row = (title: string) =>
    view.getByText(title).closest('li')!.textContent
  expect(row('Anomaly Proficiency from initial Anomaly Mastery')).toMatch(
    /18(\.0)?$/
  )
  expect(row('Squad Abloom DMG from initial Anomaly Mastery')).toMatch(/4\.2%$/)
  expect(row('Mindscape 2 Anomaly Proficiency')).toMatch(/40(\.0)?$/)
})
