import { own, ownBuff } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Phoenix_gen.json'
import english from '../../../localization/assets/locales/en/char_Phoenix.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Phoenix'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Phoenix_gen', generated)
  i18n.addResourceBundle('en', 'char_Phoenix', english)
})

// HakushinData c89ce79, character/1641.json:1072 and :1701
it('shows each heal at 20,000 Max HP under its skill and the Core Passive', () => {
  const hp = calc(key, {}).compute(own.final.hp).val
  const view = render(
    <VelinaSheet
      main={key}
      calc={calc(key, { member: [ownBuff.combat.hp.add(20_000 - hp)] })}
    >
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
  const shown = (title: string) =>
    view.getAllByText(title).map((el) => ({
      section: section(view, el),
      row: el.closest('li')?.textContent,
    }))
  expect(shown('Soul-Searching Blaze: Additional 10% Max HP Healing')).toEqual([
    {
      section: 'Soul-Searching Blaze',
      row: 'Soul-Searching Blaze: Additional 10% Max HP Healing2000',
    },
  ])
  expect(shown('Core Passive: Rebirth Healing')).toEqual([
    {
      section: 'Core Passive: Nirvana',
      row: 'Core Passive: Rebirth Healing10000',
    },
  ])
  // The Wither triggers heal the same amount
  const note = view.getByText(english.soulSearchingBlaze_healNote)
  expect(section(view, note)).toBe('Soul-Searching Blaze')
})
