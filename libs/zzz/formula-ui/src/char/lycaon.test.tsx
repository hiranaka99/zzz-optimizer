import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Lycaon_gen.json'
import english from '../../../localization/assets/locales/en/char_Lycaon.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Lycaon'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Lycaon_gen', generated)
  i18n.addResourceBundle('en', 'char_Lycaon', english)
})

/** Lycaon's sheet at level 60 and Core F */
const lycaonSheet = (potential: number, conds: Record<string, number>) =>
  render(
    <VelinaSheet main={key} calc={calc(key, { potential, conds })}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )

const core = 'Core Passive: Metallic Paws'

// HakushinData c89ce79, character/1141.json:2049 and :2147
it.each([
  [0, []],
  [1, [{ section: core, value: 30 }]],
])(
  'shows the Core Passive debuff of Potential Lv. %i as a direct DMG Bonus',
  (potential, bonus) => {
    const view = lycaonSheet(potential, { exSpecial_assistFollowUp_hit: 1 })
    for (const attribute of ['Fire', 'Electric', 'Ether', 'Physical', 'Wind']) {
      const label = `${attribute} Direct DMG Bonus`
      expect(rows(view, label), label).toEqual(bonus)
    }
    expect(view.getAllByText(/RES Reduction/)).toHaveLength(1) // Ice
  }
)
