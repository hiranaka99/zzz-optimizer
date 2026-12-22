import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Caesar_gen.json'
import english from '../../../localization/assets/locales/en/char_Caesar.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows } from './cissiaTestFixture'
import { incompleteCharSheets } from './incompleteSheets'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Caesar'

setupVelinaSheet([key, 'Piper'])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Caesar_gen', generated)
  i18n.addResourceBundle('en', 'char_Caesar', english)
})

/** Caesar's sheet at level 60 and Core F, in a squad with Piper */
const caesarSheet = (mindscape: number, conds: Record<string, number> = {}) =>
  render(
    <VelinaSheet
      main={key}
      calc={calc(key, { mindscape, conds, squad: ['Piper'] })}
    >
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )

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

it('no longer warns that the Counter Assist has no formulas', () => {
  expect(incompleteCharSheets.Caesar).toBeUndefined()
})
