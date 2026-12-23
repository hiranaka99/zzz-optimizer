import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Promeia_gen.json'
import english from '../../../localization/assets/locales/en/char_Promeia.json'
import sheetLabels from '../../../localization/assets/locales/en/sheet.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { incompleteCharSheets } from './incompleteSheets'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Promeia'
setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Promeia_gen', generated)
  i18n.addResourceBundle('en', 'char_Promeia', english)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
})

/** The text of Promeia's sheet with every Abloom setting on */
function sheetText(mindscape: number) {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core: 6,
        mindscape,
      })
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.def.add(953),
    enemy.common.unstun_.add(1),
    ...[
      'mercilessJudgmentAbloom',
      'hangingJudgmentAbloom',
      'glaciatingImpalementAbloom',
    ].map((name) => conditionalEntries(key, key, null)(name, 1)),
  ])
  const { container } = render(
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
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

it('has no incomplete-sheet warning', () => {
  expect(incompleteCharSheets.Promeia).toBeUndefined()
})
