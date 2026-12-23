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
import generated from '../../../dm-localization/assets/locales/en/char_Phoenix_gen.json'
import english from '../../../localization/assets/locales/en/char_Phoenix.json'
import sheetLabels from '../../../localization/assets/locales/en/sheet.json'
import {
  dimReadForDisplay,
  joinCatalogRows,
  refFromJoinedRow,
} from '../catalogListing'
import { formulaText } from '../formulaText'
import { loadTeamSheets } from '../teamSheets'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'

beforeAll(async () => {
  await loadTeamSheets(['Phoenix', 'Piper', 'Zhao'], [])
  i18n.addResourceBundle('en', 'char_Phoenix', english)
  i18n.addResourceBundle('en', 'char_Phoenix_gen', generated)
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

const settings = ['basicAbloom', 'ultAbloom', 'm4Abloom']
const phoenixHits = ['basicAbloomDmg', 'ultAbloomDmg', 'm4AbloomDmg']

function squad(on: string[]) {
  const members: CharacterKey[] = ['Phoenix', 'Piper', 'Zhao']
  return zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((key) =>
      withMember(
        key,
        ...charTagMapNodeEntries({
          ...initialCharacterData(key),
          level: 60,
          promotion: 5,
          core: 6,
          mindscape: 6,
        })
      )
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(953),
    enemy.common.unstun_.add(1),
    ...on.map((name) =>
      conditionalEntries('Phoenix', 'Phoenix', null)(name, 1)
    ),
  ])
}

it('lists Phoenix’s hits for a teammate with the teammate’s attribute', () => {
  const listed = (on: string[]) => {
    const view = squad(on).withTag({ src: 'Piper', dst: 'Piper' })
    return joinCatalogRows('Piper', view.listFormulas(own.listing.formulas))
  }
  const teammates = (rows: ReturnType<typeof listed>) =>
    rows.filter(({ entry }) => !['Piper', 'stat'].includes(entry.sheet))
  // Zhao's squad heals use Zhao's stats, so they stay off Piper's page
  expect(teammates(listed([]))).toEqual([])

  const rows = teammates(listed(settings))
  expect(new Set(rows.map(({ entry }) => entry.name))).toEqual(
    new Set(phoenixHits)
  )
  for (const row of rows) {
    const ref = refFromJoinedRow(row)!
    expect(ref).toEqual({
      sheet: 'Phoenix',
      name: row.entry.name,
      dim: 'anomalyDmg',
    })
    for (const target of [undefined, ref])
      expect(dimReadForDisplay(row, ref.dim, target)?.tag.attribute).toBe(
        'physical'
      )
  }
})

it('names the Base DMG of a teammate’s hit in its tooltip', () => {
  const view = squad(settings).withTag({ src: 'Piper', dst: 'Piper' })
  const hit = view
    .listFormulas(own.listing.formulas)
    .find(({ tag }) => tag.name === 'm4AbloomDmg')!
  const { formula, deps } = formulaText(view.compute(hit) as never)
  const text = (node: React.ReactNode) =>
    render(node).container.textContent?.replace(/\s+/g, ' ').trim()
  expect(text(formula)).toMatch(/^Base DMG [\d.]+ × /)
  const base = deps.find(({ name }) => text(name)?.startsWith('Base DMG'))!
  expect(text(base.formula)).toMatch(/DMG Multiplier 600% × Final ATK/)
})

it('shows each multiplier, bonus and hit next to its setting', () => {
  const calc = squad(settings)
  const key = 'Phoenix'
  const { container } = render(
    <ThemeProvider theme={theme}>
      <CalcContext.Provider value={calc as Calculator}>
        <TagContext.Provider value={{ src: key, dst: key }}>
          <SrcDstDisplayContext.Provider
            value={{ srcDisplay: { [key]: key }, dstDisplay: {} }}
          >
            <SetConditionalContext.Provider value={vi.fn()}>
              <ConditionalValuesContext.Provider
                value={settings.map((condKey) => ({
                  sheet: key,
                  src: key,
                  dst: null,
                  condKey,
                  condValue: 1,
                }))}
              >
                <CharMechanicsGroupedDisplay charKey={key} />
              </ConditionalValuesContext.Provider>
            </SetConditionalContext.Provider>
          </SrcDstDisplayContext.Provider>
        </TagContext.Provider>
      </CalcContext.Provider>
    </ThemeProvider>
  )
  // Skill level 5, two each from Mindscapes 3 and 5: 225% + 4 × 20% and
  // 300% + 4 × 27%
  const text = container.textContent!.replace(/\s+/g, ' ')
  const hit = '[\\d,.]+'
  expect(text).toMatch(
    new RegExp(
      `Basic Attack Abloom Basic Attack Abloom DMG Multiplier305%Basic Attack Abloom CRIT DMG40%Phoenix: Basic Attack Abloom DMG${hit}`
    )
  )
  expect(text).toMatch(
    new RegExp(
      `Ultimate Abloom Ultimate Abloom DMG Multiplier408%Ultimate Abloom CRIT DMG40%Phoenix: Ultimate Abloom DMG${hit}`
    )
  )
  expect(text).toMatch(
    new RegExp(
      `Additional Abloom instance Mindscape 4 Abloom DMG Multiplier600%Phoenix: Mindscape 4 Abloom DMG${hit}`
    )
  )
  expect(text).toContain('Abloom DEF Ignore40%')
})
