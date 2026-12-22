import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_PanYinhu_gen.json'
import english from '../../../localization/assets/locales/en/char_PanYinhu.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'PanYinhu'

setupVelinaSheet([key, 'JuFufu'])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_PanYinhu_gen', generated)
  i18n.addResourceBundle('en', 'char_PanYinhu', english)
})

// HakushinData c89ce79, character/1421.json:1533,1552
describe('Pan Yinhu — Depleted Qi', () => {
  it('shows the Additional Ability and Mindscape 1 as DMG Bonus', () => {
    const view = render(
      <VelinaSheet
        main={key}
        calc={calc(key, {
          mindscape: 1,
          conds: { depleted_qi: 1 },
          squad: ['JuFufu'],
        })}
      >
        <CharMechanicsGroupedDisplay charKey={key} />
      </VelinaSheet>
    )
    expect(rows(view, 'DMG Bonus')).toEqual([
      { section: 'Additional Ability: Iron Stomach', value: 20 },
      { section: 'Qi Shield', value: 10 },
    ])
    expect(rows(view, 'Enemy DMG Taken Increase')).toEqual([])
  })
})
