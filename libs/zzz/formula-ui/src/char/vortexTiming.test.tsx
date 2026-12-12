import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  SetConditionalContext,
  SrcDstDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemyDebuff,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { fireEvent, render } from '@testing-library/react'
import { useState } from 'react'
import { beforeAll, expect, it } from 'vitest'
import english from '../../../localization/assets/locales/en/sheet.json'
import { joinCatalogRows } from '../catalogListing'
import { TagTitle } from '../components/TagTitle'
import { formulaText } from '../formulaText'
import { loadTeamSheets } from '../teamSheets'
import { AnomalyTiming } from './AnomalyTiming'

const members = ['Soldier11', 'Roxy'] as const
const key = members[0]

beforeAll(async () => {
  await loadTeamSheets([...members], [])
  i18n.addResourceBundle('en', 'sheet', english)
})

function Sheet() {
  const [values, setValues] = useState<Record<string, number>>({})
  const active = Object.entries(values).map(([condKey, condValue]) => ({
    sheet: 'anomaly' as const,
    src: key,
    dst: null,
    condKey,
    condValue,
  }))
  const calc = zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((member) =>
      withMember(
        member,
        ...charTagMapNodeEntries({
          ...initialCharacterData(member),
          level: 1,
          promotion: 0,
          core: 0,
        })
      )
    ),
    own.common.critMode.add('nonCrit'),
    enemyDebuff.common.unstun_.add(1),
    ...active.map(({ sheet, src, dst, condKey, condValue }) =>
      conditionalEntries(sheet, src, dst)(condKey, condValue)
    ),
  ]).withTag({ src: key, dst: key })
  const target = joinCatalogRows(key, calc.listFormulas(own.listing.formulas))
    .find((row) => row.entry.name === 'vortexDmgInst_fire')!
    .reads.get('anomalyDmg')!
  const result = calc.compute(target)
  const tooltip = formulaText(result as never)
  return (
    <ThemeProvider theme={theme}>
      <CalcContext.Provider value={calc as Calculator}>
        <TagContext.Provider value={{ src: key, dst: key }}>
          <SrcDstDisplayContext.Provider
            value={{ srcDisplay: { Soldier11: key }, dstDisplay: {} }}
          >
            <ConditionalValuesContext.Provider value={active}>
              <SetConditionalContext.Provider
                value={(sheet, name, src, dst, value) => {
                  expect([sheet, src, dst]).toEqual(['anomaly', key, null])
                  setValues({ ...values, [name]: value })
                }}
              >
                <AnomalyTiming />
                <TagTitle tag={target.tag} />
                <output>{result.val}</output>
                {tooltip.deps.map((row, i) => (
                  <div key={i}>
                    {row.name} {row.formula}
                  </div>
                ))}
              </SetConditionalContext.Provider>
            </ConditionalValuesContext.Provider>
          </SrcDstDisplayContext.Provider>
        </TagContext.Provider>
      </CalcContext.Provider>
    </ThemeProvider>
  )
}

it('compares both application orders with the Fire Vortex Optimize target and tooltip', () => {
  const view = render(<Sheet />)
  const elapsed = view.getByRole('slider', { name: 'Elapsed Anomaly time (s)' })
  fireEvent.change(elapsed, { target: { value: '5' } })
  expect(view.getByText('Fire Vortex Damage')).toBeTruthy()
  function check(multiplier: string, remaining: string, damage: number) {
    expect(view.container.textContent).toContain(
      `DMG Multiplier ${multiplier}%`
    )
    expect(view.container.textContent).toContain(`Remaining Time ${remaining}s`)
    expect(Number(view.getByRole('status').textContent)).toBeCloseTo(damage, 8)
  }
  check('1400', '5', 1666.56)
  const toggle = () =>
    fireEvent.click(
      view.getByRole('button', { name: 'Windswept was applied first' })
    )
  toggle()
  check('1900', '10', 2261.76)
  toggle()
  check('1400', '5', 1666.56)
})
