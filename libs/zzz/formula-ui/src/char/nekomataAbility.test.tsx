import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Nekomata_gen.json'
import english from '../../../localization/assets/locales/en/char_Nekomata.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows, section as sectionOf } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Nekomata'
const section = 'Additional Ability: Catwalk'

setupVelinaSheet([key, 'Billy'])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Nekomata_gen', generated)
  i18n.addResourceBundle('en', 'char_Nekomata', english)
})

/** Nekomata's sheet with Billy and 2 Additional Ability stacks */
const nekomataSheet = (potential: number) =>
  render(
    <VelinaSheet
      main={key}
      calc={calc(key, {
        potential,
        squad: ['Billy'],
        conds: { assaults_inflicted: 2 },
      })}
    >
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )

// HakushinData c89ce79, character/1021.json:1551 and 1628
it.each([
  { potential: 0, dodgeCounter: [] },
  { potential: 1, dodgeCounter: [{ section, value: 70 }] },
])(
  'shows the DMG Bonus rows that Potential Lv. $potential has',
  ({ potential, dodgeCounter }) => {
    const view = nekomataSheet(potential)
    expect(rows(view, 'EX Special DMG Bonus')).toEqual([{ section, value: 70 }])
    expect(rows(view, 'Dodge Counter DMG Bonus')).toEqual(dodgeCounter)
  }
)

it('names both triggers of the stacks', () => {
  const view = nekomataSheet(1)
  const label = view.getByText(
    'After any squad member inflicts Assault or, from Potential Lv. 1, Nekomata uses Dodge: Disappearing Tail'
  )
  expect(sectionOf(view, label)).toBe(section)
})
