import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Harumasa_gen.json'
import english from '../../../localization/assets/locales/en/char_Harumasa.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key: CharacterKey = 'Harumasa'
const section = 'Potential Awakening: Focus'
const label =
  'Potential Awakening: Focus active, for 12s after an EX Special Attack, Chain Attack or Ultimate'
const combatAtk = 'Combat ATK%'
const resIgn = 'Electric Dash Direct DMG RES Ignore'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Harumasa_gen', generated)
  i18n.addResourceBundle('en', 'char_Harumasa', english)
})
afterEach(() => {
  vi.unstubAllEnvs()
})

function harumasaSheet(potential: number, focus: number) {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        potential,
      })
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    conditionalEntries(key, key, null)('focus', focus),
  ])
  return render(
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}

// HakushinData c89ce79, character/1201.json:2119-2160
it.each([
  { potential: 2, atk_: 4, resIgn_: 5 },
  { potential: 3, atk_: 6, resIgn_: 7.5 },
  { potential: 6, atk_: 12, resIgn_: 15 },
])(
  'shows Focus with both of its buffs at Potential Lv. $potential',
  ({ potential, atk_, resIgn_ }) => {
    const view = harumasaSheet(potential, 1)
    expect(view.getAllByRole('button', { name: label })).toHaveLength(1)
    expect(rows(view, combatAtk)).toEqual([{ section, value: atk_ }])
    expect(rows(view, resIgn)).toEqual([{ section, value: resIgn_ }])
  }
)

it.each([0, 1])('hides the whole section at Potential Lv. %i', (potential) => {
  // Zero rows show in development, so they can't pass for a hidden section
  vi.stubEnv('NODE_ENV', 'development')
  const view = harumasaSheet(potential, 1)
  expect(view.queryByRole('button', { name: label })).toBeNull()
  expect(view.queryByText(section)).toBeNull()
  expect(view.queryByRole('heading', { name: 'Potential' })).toBeNull()
  expect(rows(view, combatAtk)).toEqual([])
  expect(rows(view, resIgn)).toEqual([])
})

it('keeps the section with Focus off from Potential Lv. 2', () => {
  const view = harumasaSheet(2, 0)
  expect(view.getByRole('heading', { name: 'Potential' })).toBeTruthy()
  expect(view.getByRole('button', { name: label })).toBeTruthy()
  expect(rows(view, combatAtk)).toEqual([])
  expect(rows(view, resIgn)).toEqual([])
})
