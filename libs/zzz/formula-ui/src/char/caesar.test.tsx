import { expect, it } from 'vitest'
import { renderSheet, rows, setupSheets } from './sheetTestUtils'

const key = 'Caesar'

setupSheets(key, 'Piper')

/** Caesar's sheet at level 60 and Core F, in a squad with Piper */
const caesarSheet = (mindscape: number, conds: Record<string, number> = {}) =>
  renderSheet(key, { mindscape, conds, squad: ['Piper'] })

// HakushinData c89ce79, character/1071.json:1860
it.each([0, 6])(
  'shows the Additional Ability as 25%% DMG Bonus at Mindscape %i',
  (mindscape) => {
    const view = caesarSheet(mindscape, { ability_debuff: 1 })
    expect(rows(view, 'DMG Bonus')).toEqual([
      { section: 'Additional Ability: Battle Spirit', value: 25 },
    ])
    expect(rows(view, 'Enemy DMG Taken Increase')).toEqual([])
  }
)

// HakushinData c89ce79, character/1071.json:1993
it('shows the full Mindscape 6 DMG Bonus against the primary target', () => {
  const m6Dmg =
    'EX Special Attack: Overpowered Shield Bash and Assist Follow-Up: Aiding Blade DMG to the primary target'
  expect(rows(caesarSheet(6), m6Dmg)).toEqual([
    { section: "Overlord's Will", value: 100 },
  ])
})
