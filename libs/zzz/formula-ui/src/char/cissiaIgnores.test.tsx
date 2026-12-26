import { ownBuff } from '@genshin-optimizer/zzz/formula'
import { expect, it } from 'vitest'
import { renderSheet, rows, setupSheets } from './sheetTestUtils'

setupSheets('Cissia')

/** Cissia with 1.7 initial Energy Regen */
const sheet = (mindscape: number, venom: number) =>
  renderSheet('Cissia', {
    mindscape,
    member: [ownBuff.initial.enerRegen.add(0.14)],
    conds: { venom },
  })

const defIgn = 'Squad Electric DEF ignore'
const resIgn = 'Squad Electric RES ignore'
const core = 'Core Passive: Fatal Concoction'
const m1 = 'Traveler and Prey'

// ZZZ 3.4 text, HakushinData c89ce79, character/1521.json#L1478 and #L1588.
// 1.7 Energy Regen is 2.5 steps over 1.4: 6% + 2.5 × 1%, and 140% of that at M1.
it.each([
  { mindscape: 0, def: 8.5, res: [] },
  { mindscape: 1, def: 11.9, res: [{ section: m1, value: 5 }] },
])(
  'lists the ignores in their sections at M$mindscape',
  ({ mindscape, def, res }) => {
    const view = sheet(mindscape, 1)
    expect(rows(view, defIgn)).toEqual([{ section: core, value: def }])
    expect(rows(view, resIgn)).toEqual(res)
  }
)

it('lists neither ignore while Venom is off', () => {
  const view = sheet(1, 0)
  expect(rows(view, defIgn)).toEqual([])
  expect(rows(view, resIgn)).toEqual([])
})
