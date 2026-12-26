import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import { renderSheet, rows, setupSheets } from './sheetTestUtils'

const key = 'Promeia'
setupSheets(key, 'Piper', 'Ellen')

/** Promeia's sheet with both Additional Ability settings on */
const sheet = (mindscape: number, teammate: CharacterKey) =>
  renderSheet(key, {
    mindscape,
    squad: [teammate],
    conds: { exSpecialUsed: 1, presumptionOfGuilt: 1 },
  })

const buildup = 'Ice Anomaly Buildup Rate'
const defIgn = 'Squad Abloom DEF ignore'
const m1DefIgn = 'Additional squad Abloom DEF ignore'
const resIgn = 'Attribute Anomaly and Disorder DMG All-Attribute RES ignore'
const ability = 'Additional Ability: Vessel of Ice'
const m1 = 'Innocent Idealism'
const m6 = 'To Be Continued'

// ZZZ 3.4 text, HakushinData c89ce79, character/1541.json#L1623 and #L1733.
it.each([
  { mindscape: 0, additional: [], res: [] },
  { mindscape: 1, additional: [{ section: m1, value: 20 }], res: [] },
  {
    mindscape: 6,
    additional: [{ section: m1, value: 20 }],
    res: [{ section: m6, value: 15 }],
  },
])(
  'lists each bonus in its section at M$mindscape',
  ({ mindscape, additional, res }) => {
    const view = sheet(mindscape, 'Piper')
    expect(rows(view, buildup)).toEqual([{ section: ability, value: 30 }])
    expect(rows(view, defIgn)).toEqual([{ section: ability, value: 40 }])
    expect(rows(view, m1DefIgn)).toEqual(additional)
    expect(rows(view, resIgn)).toEqual(res)
  }
)

it('lists only the Mindscape 6 bonus without another Anomaly or Support Agent', () => {
  const view = sheet(6, 'Ellen')
  for (const title of [buildup, defIgn, m1DefIgn])
    expect(rows(view, title)).toEqual([])
  expect(rows(view, resIgn)).toEqual([{ section: m6, value: 15 }])
})
