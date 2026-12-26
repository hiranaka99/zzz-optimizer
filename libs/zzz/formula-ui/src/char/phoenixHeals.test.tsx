import { own, ownBuff } from '@genshin-optimizer/zzz/formula'
import { expect, it } from 'vitest'
import english from '../../../localization/assets/locales/en/char_Phoenix.json'
import { calc } from '../formulaTestUtils'
import { renderSheet, section, setupSheets } from './sheetTestUtils'

const key = 'Phoenix'

setupSheets(key)

// HakushinData c89ce79, character/1641.json:1072 and :1701
it('shows each heal at 20,000 Max HP under its skill and the Core Passive', () => {
  const hp = calc(key, {}).compute(own.final.hp).val
  const view = renderSheet(key, {
    member: [ownBuff.combat.hp.add(20_000 - hp)],
  })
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
