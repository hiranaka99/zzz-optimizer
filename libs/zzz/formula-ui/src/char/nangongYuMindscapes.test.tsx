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

function sheet(mindscape: number, conds: Record<string, number> = {}) {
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

// Matches a label whose in-game terms are wrapped in <strong>.
const label = (text: string) => (_: string, el: Element | null) =>
  el?.textContent === text &&
  [...el.children].every((child) => child.textContent !== text)

const row = (view: ReturnType<typeof render>, title: string) =>
  view.getByText(title).closest('li')!.textContent

const charging = 'Adorable Explosive Impact Daze increase'
const m1 = 'Enemy All-Attribute DMG RES reduction'
const m4Prof = 'Mindscape 4 Anomaly Proficiency'
const m4Buildup = 'Adorable Explosive Impact Anomaly Buildup increase'
const m6 = 'Daze increase of all attacks'

// ZZZ 3.4 text, HakushinData c89ce79, character/1511.json:278 and 1582
it('shows the precise charging Daze only while its setting is on', () => {
  const view = render(sheet(0))
  expect(
    view.getByText(
      label('Basic Attack: Adorable Explosive Impact uses precise charging')
    )
  ).toBeTruthy()
  expect(view.queryByText(charging)).toBeNull()
  view.rerender(sheet(0, { preciseCharging: 1 }))
  expect(row(view, charging)).toMatch(/20(\.0)?%/)
})

it('shows the Mindscape settings and values once unlocked', () => {
  const view = render(sheet(6))
  expect(
    view.getByText(
      label(
        'Hit an enemy with Basic Attack: Adorable Explosive Impact or an EX Special Attack in the last 40s'
      )
    )
  ).toBeTruthy()
  expect(view.queryByText(m1)).toBeNull()
  expect(row(view, m4Prof)).toContain('40')
  expect(row(view, m4Buildup)).toMatch(/35(\.0)?%/)
  expect(row(view, m6)).toMatch(/50(\.0)?%/)
  view.rerender(sheet(6, { m1Debuff: 1 }))
  expect(row(view, m1)).toMatch(/18(\.0)?%/)
})

it('shows no Mindscape value below its Mindscape, even with a saved setting', () => {
  const view = render(sheet(0, { m1Debuff: 1 }))
  for (const title of [m1, m4Prof, m4Buildup, m6]) {
    const shown = view.queryByText(title)?.closest('li')?.textContent
    if (shown) expect(shown.replace(title, '')).toMatch(/^\D*0(\.0+)?%?$/)
  }
})
