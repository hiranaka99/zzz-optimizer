import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Nicole_gen.json'
import english from '../../../localization/assets/locales/en/char_Nicole.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Nicole'

setupVelinaSheet([key, 'ZhuYuan'])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Nicole_gen', generated)
  i18n.addResourceBundle('en', 'char_Nicole', english)
})

// "all units deal 25% more Ether DMG" (char_Nicole_gen.json ability)
it('shows the Additional Ability as Ether DMG Bonus, not as DMG Bonus', () => {
  const view = render(
    <VelinaSheet
      main={key}
      calc={calc(key, { conds: { bulletsOrFieldHit: 1 }, squad: ['ZhuYuan'] })}
    >
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
  expect(rows(view, 'Ether DMG Bonus')).toEqual([
    { section: 'Additional Ability: Hare of Many Burrows', value: 25 },
  ])
  expect(rows(view, 'DMG Bonus')).toEqual([])
})
