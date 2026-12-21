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
setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_NangongYu_gen', generated)
  i18n.addResourceBundle('en', 'char_NangongYu', english)
})

function sheet(conds: Record<string, number> = {}) {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core: 6,
      })
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    ...Object.entries(conds).map(([name, value]) =>
      conditionalEntries(key, key, null)(name, value)
    ),
  ])
  return (
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}

const settingLabel =
  'Hit an enemy with Basic Attack: Adorable Explosive Impact or an EX Special Attack in the last 30s'
// Matches a label whose in-game terms are wrapped in <strong>.
const label = (text: string) => (_: string, el: Element | null) =>
  el?.textContent === text &&
  [...el.children].every((child) => child.textContent !== text)

// ZZZ 3.4 Core F text, HakushinData c89ce79, character/1511.json:1472
it('shows the Core Passive stats, and the 30s buff only while its setting is on', () => {
  const view = render(sheet())
  const row = (title: string) =>
    view.getByText(title).closest('li')!.textContent
  expect(row('Anomaly Proficiency')).toContain('120')
  // 90 base + 36 from Core F is 126 initial Anomaly Mastery, 16 over 110
  expect(row('Impact from initial Anomaly Mastery')).toContain('16')
  expect(view.getByText(label(settingLabel))).toBeTruthy()

  const buffs = {
    'Anomaly Buildup Rate increase': '35',
    'Daze increase': '20',
    'Squad DMG Bonus': '25',
  }
  for (const title of Object.keys(buffs))
    expect(view.queryByText(title)).toBeNull()
  view.rerender(sheet({ coreBuff: 1 }))
  for (const [title, value] of Object.entries(buffs))
    expect(row(title)).toMatch(new RegExp(`${value}(\\.0)?%`))
})
