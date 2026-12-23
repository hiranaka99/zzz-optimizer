import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Yuzuha_gen.json'
import english from '../../../localization/assets/locales/en/char_Yuzuha.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Yuzuha'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Yuzuha_gen', generated)
  i18n.addResourceBundle('en', 'char_Yuzuha', english)
})

const { BasicAttackSugarburstSparkles, BasicAttackSugarburstSparklesMax } =
  generated.basic

// 7% + 1.5% per Basic Attack level. HakushinData c89ce79,
// character/1411.json:682 and :719
it.each([
  [1, 8.5],
  [12, 25],
])(
  'shows the Anomaly Buildup Rate of both Sugarburst attacks at Basic level %i',
  (skillLevel, value) => {
    const view = render(
      <VelinaSheet main={key} calc={calc(key, { skillLevel })}>
        <CharMechanicsGroupedDisplay charKey={key} />
      </VelinaSheet>
    )
    const title =
      'Basic Attack: Sugarburst Sparkles (including Max) Anomaly Buildup increase'
    expect(rows(view, title)).toEqual([
      { section: BasicAttackSugarburstSparkles.name, value },
      { section: BasicAttackSugarburstSparklesMax.name, value },
    ])
  }
)
