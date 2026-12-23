import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  SetConditionalContext,
  SrcDstDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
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
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { render } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import burniceGen from '../../../dm-localization/assets/locales/en/char_Burnice_gen.json'
import graceGen from '../../../dm-localization/assets/locales/en/char_Grace_gen.json'
import vivianGen from '../../../dm-localization/assets/locales/en/char_Vivian_gen.json'
import burnice from '../../../localization/assets/locales/en/char_Burnice.json'
import grace from '../../../localization/assets/locales/en/char_Grace.json'
import vivian from '../../../localization/assets/locales/en/char_Vivian.json'
import sheetLabels from '../../../localization/assets/locales/en/sheet.json'
import { loadTeamSheets } from '../teamSheets'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'

beforeAll(async () => {
  await loadTeamSheets(['Vivian', 'Burnice', 'Grace'], [])
  i18n.addResourceBundle('en', 'char_Vivian', vivian)
  i18n.addResourceBundle('en', 'char_Vivian_gen', vivianGen)
  i18n.addResourceBundle('en', 'char_Burnice', burnice)
  i18n.addResourceBundle('en', 'char_Burnice_gen', burniceGen)
  i18n.addResourceBundle('en', 'char_Grace', grace)
  i18n.addResourceBundle('en', 'char_Grace_gen', graceGen)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
})
afterAll(() => {
  vi.unstubAllGlobals()
})

/** The text of `key`'s sheet with one of its settings at `value` */
function sheetText(
  key: CharacterKey,
  value: number,
  { setting = 'abloom', mindscape = 2 } = {}
) {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core: 6,
        mindscape,
        // Burnice's and Grace's Abloom need Potential Lv. 1
        potential: 1,
      })
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(953),
    enemy.common.unstun_.add(1),
    conditionalEntries(key, key, null)(setting, value),
  ])
  const { container } = render(
    <ThemeProvider theme={theme}>
      <CalcContext.Provider value={calc as Calculator}>
        <TagContext.Provider value={{ src: key, dst: key }}>
          <SrcDstDisplayContext.Provider
            value={{ srcDisplay: { [key]: key }, dstDisplay: {} }}
          >
            <SetConditionalContext.Provider value={vi.fn()}>
              <ConditionalValuesContext.Provider
                value={[
                  {
                    sheet: key,
                    src: key,
                    dst: null,
                    condKey: setting,
                    condValue: value,
                  },
                ]}
              >
                <CharMechanicsGroupedDisplay charKey={key} />
              </ConditionalValuesContext.Provider>
            </SetConditionalContext.Provider>
          </SrcDstDisplayContext.Provider>
        </TagContext.Provider>
      </CalcContext.Provider>
    </ThemeProvider>
  )
  return container.textContent!.replace(/\s+/g, ' ')
}

// Ether, Electric, Fire, Physical, Ice and Wind (3.4 char_<Agent>_gen.json).
// Vivian: 6.15%, 3.2%, 8%, 0.75%, 1.08% and 0.32% per 10 AP at Core F, with 118
// AP and Mindscape 2's 130%
it.each([
  [
    'Vivian',
    'Vivian: Core Passive Abloom DMG',
    ['94.3%', '49.1%', '122.7%', '11.5%', '16.6%', '4.9%'],
  ],
  [
    'Burnice',
    'Burnice: Intense Heat Tossing Method Abloom DMG',
    ['480%', '240%', '600%', '42.1%', '60%', '24%'],
  ],
  [
    'Grace',
    'Grace: Pulse Grenade Abloom DMG',
    ['560%', '280%', '700%', '50%', '70%', '28.0%'],
  ],
] as const)(
  'shows %s’s multipliers and hit next to the setting',
  (key, label, multipliers) => {
    const text = sheetText(key, 1)
    const shown = [
      ...text.matchAll(/Abloom[^%]*?Anomaly Damage Multiplier([\d.]+%)/g),
    ].map(([, value]) => value)
    expect(shown).toEqual(multipliers)
    expect(text).toMatch(
      new RegExp(`Anomaly Damage Multiplier${multipliers[5]}${label}[\\d,.]+`)
    )
    expect(sheetText(key, 0)).not.toContain(label)
  }
)

it('shows Vivian’s M2 RES ignore as an Abloom bonus', () => {
  expect(sheetText('Vivian', 1)).toMatch(/Abloom[^%]*RES Ignore15%/i)
})

// 3.4 char_Vivian_gen.json, mindscapes.6: up to 5 Guard Feathers, for 5 times
// the shares above
it('shows Vivian’s M6 Abloom once Guard Feathers are consumed', () => {
  const label = 'Vivian: Mindscape 6 Abloom DMG'
  const at = (feathers: number, mindscape = 6) =>
    sheetText('Vivian', feathers, {
      setting: 'guard_feathers_consumed',
      mindscape,
    })
  const text = at(5)
  expect(
    [...text.matchAll(/Anomaly Damage Multiplier([\d.]+%)/g)].map(
      ([, value]) => value
    )
  ).toEqual(['471.7%', '245.4%', '613.6%', '57.5%', '82.8%', '24.5%'])
  expect(text).toMatch(new RegExp(`24.5%${label}[\\d,.]+`))
  // Mindscape 2's RES ignore covers this hit too, without the other setting
  expect(text).toMatch(/Abloom[^%]*RES Ignore15%/i)
  expect(at(0)).not.toContain(label)
  expect(at(5, 5)).not.toContain(label)
})
