import { expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Yuzuha_gen.json'
import { renderSheet, rows, setupSheets } from './sheetTestUtils'

const key = 'Yuzuha'

setupSheets(key)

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
    const view = renderSheet(key, { skillLevel })
    const title =
      'Basic Attack: Sugarburst Sparkles (including Max) Anomaly Buildup increase'
    expect(rows(view, title)).toEqual([
      { section: BasicAttackSugarburstSparkles.name, value },
      { section: BasicAttackSugarburstSparklesMax.name, value },
    ])
  }
)
