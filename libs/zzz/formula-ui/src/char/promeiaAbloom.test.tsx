import { expect, it } from 'vitest'
import { renderSheet, setupSheets } from './sheetTestUtils'

const key = 'Promeia'
setupSheets(key)

/** The text of Promeia's sheet with every Abloom setting on */
function sheetText(mindscape: number) {
  const { container } = renderSheet(key, {
    mindscape,
    skillLevel: 1,
    conds: {
      mercilessJudgmentAbloom: 1,
      hangingJudgmentAbloom: 1,
      glaciatingImpalementAbloom: 1,
    },
  })
  return container.textContent!.replace(/\s+/g, ' ')
}

const setting = (name: string, row: string, multiplier: string, hit = '') =>
  new RegExp(`${name} Abloom ${row}${multiplier}%${hit && `${hit}[\\d,.]+`}`)
const mercilessJudgment = 'Execution - Merciless Judgment'
const m6Hit = 'Promeia: Mindscape 6 Abloom DMG'

// ZZZ 3.4 text, HakushinData c89ce79, character/1541.json#L1717, #L1132, #L1137,
// #L1743 and #L1767
it('shows each Abloom’s multiplier and damage next to its setting', () => {
  const text = sheetText(6)
  for (const row of [
    setting(
      mercilessJudgment,
      'EX Special Attack Abloom DMG Multiplier',
      '635',
      'Promeia: EX Special Attack Abloom DMG'
    ),
    setting(
      'Hanging Judgment',
      'Chain Attack Abloom DMG Multiplier',
      '100',
      'Promeia: Chain Attack Abloom DMG'
    ),
    setting(
      'Glaciating Impalement',
      'Ultimate Abloom DMG Multiplier',
      '250',
      'Promeia: Ultimate Abloom DMG'
    ),
    // Mindscape 2 adds to Merciless Judgment's
    setting(
      mercilessJudgment,
      'EX Special Attack Abloom DMG Multiplier increase',
      '120'
    ),
    setting(
      mercilessJudgment,
      'Mindscape 6 Abloom DMG Multiplier',
      '200',
      m6Hit
    ),
  ])
    expect(text).toMatch(row)
})

it('hides the Mindscape 2 and 6 multipliers below them', () => {
  const text = sheetText(1)
  expect(text).toMatch(
    setting(mercilessJudgment, 'EX Special Attack Abloom DMG Multiplier', '635')
  )
  expect(text).not.toMatch(
    setting(
      mercilessJudgment,
      'EX Special Attack Abloom DMG Multiplier increase',
      '120'
    )
  )
  expect(text).not.toMatch(
    setting(mercilessJudgment, 'Mindscape 6 Abloom DMG Multiplier', '200')
  )
  expect(text).not.toContain(m6Hit)
})
