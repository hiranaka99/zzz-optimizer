import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { conditionalEntries } from '@genshin-optimizer/zzz/formula'
import { fireEvent, type render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Kafka_gen.json'
import type { Setup } from '../formulaTestUtils'
import {
  renderSheet,
  section,
  sectionRows,
  setupSheets,
} from './sheetTestUtils'

const key: CharacterKey = 'Kafka'

setupSheets(key, 'Aria')

const kafkaSheet = (setup: Setup, update?: SetConditionalFunc) =>
  renderSheet(key, setup, update)

const m6 = generated.mindscapes[6].name
const afterUlt =
  "Half-cost uses of EX Special Attack: Nocturne Hunt remain (6 after Ultimate: Requiem for Yesterday). Nocturne Hunt - Aria spends them too, but doesn't gain this bonus"

/** The percentages in the Mindscape 6 section */
const m6Values = (view: ReturnType<typeof render>) =>
  sectionRows(view, m6).map((row) => row.match(/[\d.]+%/)?.[0])

// 30% DEF ignore, and 45% Anomaly Buildup Rate only with half-cost uses left:
// HakushinData c89ce79, character/1651.json:1823
it('gates only the Mindscape 6 Anomaly Buildup Rate on the uses after her Ultimate', () => {
  const update = vi.fn<SetConditionalFunc>()
  const off = kafkaSheet({ mindscape: 6 }, update)
  const toggle = off.getByRole('button', { name: afterUlt })
  expect(section(off, toggle)).toBe(m6)
  expect(m6Values(off)).toEqual(['30%'])
  fireEvent.click(toggle)
  expect(update).toHaveBeenLastCalledWith(key, 'm6_after_ult', key, null, 1)
  off.unmount()

  const on = kafkaSheet({ mindscape: 6, conds: { m6_after_ult: 1 } })
  expect(m6Values(on)).toEqual(['30%', '45%'])
})

it('shows who built the Anomaly for her Polarity Disorders only', () => {
  const view = kafkaSheet({
    squad: ['Aria'],
    team: [conditionalEntries('anomaly', key, null)('enemyAnomaly', 3)],
  })
  const builtBy = view.getAllByText('Built by').map((el) => el.closest('li')!)
  expect(builtBy.map((row) => [section(view, row), row.textContent])).toEqual([
    [generated.basic.BasicAttackDiscordantEcho.name, 'Built byAria'],
    [generated.chain.UltimateRequiemForYesterday.name, 'Built byAria'],
  ])
})
