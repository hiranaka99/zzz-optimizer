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
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_NangongYu_gen.json'
import english from '../../../localization/assets/locales/en/char_NangongYu.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'NangongYu'
const teammate = 'Burnice'
setupVelinaSheet([key, teammate])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_NangongYu_gen', generated)
  i18n.addResourceBundle('en', 'char_NangongYu', english)
})

function sheet({ mindscape = 0, stunned = 0, misstep = 0 }) {
  const member = (key: CharacterKey, mindscape = 0) =>
    withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        mindscape,
      })
    )
  const calc = zzzCalculatorWithEntries([
    ...teamData([key, teammate]),
    ...member(key, mindscape),
    ...member(teammate),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    conditionalEntries('enemy', key, null)('isStunned', stunned),
    conditionalEntries(key, key, null)('misstep', misstep),
  ])
  return (
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}

const settingLabel =
  'Enemy has Misstep from the third hit of Basic Attack: Adorable Explosive Impact or from Ultimate: Meteor Shower (counts while Stunned)'
// Matches a label whose in-game terms are wrapped in <strong>.
const label = (text: string) => (_: string, el: Element | null) =>
  el?.textContent === text &&
  [...el.children].every((child) => child.textContent !== text)

const buildup = 'Squad Anomaly Buildup increase on a Stunned enemy'
const chainBuildup =
  'Additional squad Chain Attack Anomaly Buildup increase on a Stunned enemy'
const stunMultiplier = 'Stun DMG Multiplier increase'

// ZZZ 3.4 text, HakushinData c89ce79, character/1511.json
it('shows the squad buildup while the enemy is Stunned, and Misstep while its setting is on', () => {
  const view = render(sheet({}))
  const rows = (title: string) =>
    view.queryAllByText(title).map((el) => el.closest('li')!.textContent)
  expect(view.getAllByText(label(settingLabel)).length).toBe(1)
  for (const title of [buildup, chainBuildup, stunMultiplier])
    expect(rows(title)).toEqual([])

  view.rerender(sheet({ stunned: 1 }))
  for (const title of [buildup, chainBuildup])
    expect(rows(title)).toEqual([expect.stringMatching(/30(\.0)?%/)])
  expect(rows(stunMultiplier)).toEqual([])

  view.rerender(sheet({ stunned: 1, misstep: 1 }))
  expect(rows(stunMultiplier)).toEqual([expect.stringMatching(/30(\.0)?%/)])
})

it('repeats the Misstep setting under M2 with the doubled value', () => {
  const view = render(sheet({ mindscape: 2, stunned: 1, misstep: 1 }))
  expect(view.getAllByText(label(settingLabel)).length).toBe(2)
  const values = view
    .getAllByText(stunMultiplier)
    .map((el) => el.closest('li')!.textContent)
  expect(values.length).toBe(2)
  for (const value of values) expect(value).toMatch(/60(\.0)?%/)
})
