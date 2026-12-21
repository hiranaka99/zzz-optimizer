import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_StarlightBilly_gen.json'
import english from '../../../localization/assets/locales/en/char_StarlightBilly.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { incompleteCharSheets } from './incompleteSheets'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'StarlightBilly'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_StarlightBilly_gen', generated)
  i18n.addResourceBundle('en', 'char_StarlightBilly', english)
})

function billySheet(mindscape: number, exSpecialHit: number) {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        mindscape,
      })
    ),
    own.common.critMode.add('nonCrit'),
    conditionalEntries(key, key, null)('exSpecialHit', exSpecialHit),
  ])
  return (
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}

/** The innermost element with this text, whose in-game terms are in <strong> */
const label = (text: string) => (_: string, el: Element | null) =>
  el?.textContent === text &&
  [...el.children].every((child) => child.textContent !== text)

const setting = label('Hit an enemy with an EX Special Attack in the last 45s')
const value = label('Physical Direct DMG RES Ignore')

// ZZZ 3.4 text, HakushinData c89ce79, character/1531.json#L1690
it('shows the M1 setting, and its RES ignore only while it is on', () => {
  const view = render(billySheet(1, 0))
  expect(view.getByText(setting)).toBeTruthy()
  expect(view.queryByText(value)).toBeNull()

  view.rerender(billySheet(1, 1))
  expect(view.getByText(value).closest('li')!.textContent).toMatch(/18(\.0)?%/)
})

it('hides the M1 setting and RES ignore below M1, even with a saved setting', () => {
  const view = render(billySheet(0, 1))
  expect(view.queryByText(setting)).toBeNull()
  expect(view.queryByText(value)).toBeNull()
})

it('no longer warns that M1 is missing', () => {
  const { note, issues } = incompleteCharSheets.StarlightBilly!
  expect(note).toContain('Mindscapes 2, 4 and 6 are not modelled yet')
  expect(issues).toEqual([61])
})
