import { expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Promeia_gen.json'
import { label, renderSheet, section, setupSheets } from './sheetTestUtils'

const key = 'Promeia'
setupSheets(key)

const setting = (name: string, row: string, multiplier: string, hit = '') =>
  new RegExp(`${name} Abloom ${row}${multiplier}%${hit && `${hit}[\\d,.]+`}`)
const mercilessJudgment = 'Execution - Merciless Judgment'
const m6Hit = 'Promeia: Mindscape 6 Abloom DMG'

// ZZZ 3.4 text, HakushinData c89ce79, character/1541.json#L1717, #L1132, #L1137,
// #L1743 and #L1767
it('shows each Abloom’s multiplier and damage next to its setting', () => {
  const view = renderSheet(key, {
    mindscape: 6,
    skillLevel: 1,
    conds: {
      mercilessJudgmentAbloom: 1,
      hangingJudgmentAbloom: 1,
      glaciatingImpalementAbloom: 1,
    },
  })
  const controls = view.getAllByText(
    label(`EX Special Attack: ${mercilessJudgment} Abloom`)
  )
  expect(controls.map((control) => section(view, control))).toEqual([
    generated.core.name,
    generated.mindscapes[2].name,
    generated.mindscapes[6].name,
  ])
  const text = view.container.textContent!.replace(/\s+/g, ' ')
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
