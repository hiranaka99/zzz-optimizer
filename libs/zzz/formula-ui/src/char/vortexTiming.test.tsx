import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  DocumentDisplay,
  SetConditionalContext,
  SrcDstDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemyDebuff,
  formulaCatalog,
  own,
  type TagMapNodeEntries,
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
import ariaGenerated from '../../../dm-localization/assets/locales/en/char_Aria_gen.json'
import ariaEnglish from '../../../localization/assets/locales/en/char_Aria.json'
import english from '../../../localization/assets/locales/en/sheet.json'
import { joinCatalogRows } from '../catalogListing'
import { TagTitle } from '../components/TagTitle'
import { formulaText } from '../formulaText'
import { charSheets, loadTeamSheets } from '../teamSheets'
import { AnomalyTiming } from './AnomalyTiming'

beforeAll(async () => {
  await loadTeamSheets(
    ['Soldier11', 'Sunbringer', 'Roxy', 'Aria', 'Nicole'],
    []
  )
  i18n.addResourceBundle('en', 'char_Aria_gen', ariaGenerated)
  i18n.addResourceBundle('en', 'char_Aria', ariaEnglish)
  i18n.addResourceBundle('en', 'sheet', english)
})

function calculator(
  members: CharacterKey[],
  conditions: TagMapNodeEntries = []
) {
  const key = members[0]
  return zzzCalculatorWithEntries([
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
    ...conditions,
  ]).withTag({ src: key, dst: key })
}

function Sheet({
  members = ['Soldier11', 'Roxy'],
  name = 'vortexDmgInst_fire',
}: {
  members?: CharacterKey[]
  name?: string
}) {
  const key = members[0]
  const [values, setValues] = useState<Record<string, number>>({})
  const active = Object.entries(values).map(([condKey, condValue]) => ({
    sheet: 'anomaly' as const,
    src: key,
    dst: null,
    condKey,
    condValue,
  }))
  const calc = calculator(
    members,
    active.map(({ sheet, src, dst, condKey, condValue }) =>
      conditionalEntries(sheet, src, dst)(condKey, condValue)
    )
  )
  const target = joinCatalogRows(key, calc.listFormulas(own.listing.formulas))
    .find((row) => row.entry.name === name)!
    .reads.get('anomalyDmg')!
  const result = calc.compute(target)
  const tooltip = formulaText(result as never)
  return (
    <ThemeProvider theme={theme}>
      <CalcContext.Provider value={calc as Calculator}>
        <TagContext.Provider value={{ src: key, dst: key }}>
          <SrcDstDisplayContext.Provider
            value={{ srcDisplay: { [key]: key }, dstDisplay: {} }}
          >
            <ConditionalValuesContext.Provider value={active}>
              <SetConditionalContext.Provider
                value={(sheet, name, src, dst, value) => {
                  expect([sheet, src, dst]).toEqual(['anomaly', key, null])
                  setValues({ ...values, [name]: value })
                }}
              >
                <AnomalyTiming />
                {key === 'Aria' &&
                  charSheets.Aria!.core!.documents.map((document, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: The Core documents have a fixed order.
                    <DocumentDisplay key={i} document={document} />
                  ))}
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

// 3.4 char_Aria_gen.json:221–227 and Aria.json abilityParams[2].
it('shows Collaborative Stage changing with the squad on Aria’s sheet', () => {
  const name = 'disorderDmgInst_ether'
  const view = render(<Sheet members={['Aria']} name={name} />)
  expect(view.container.textContent).toContain('Collaborative Stage inactive')
  expect(view.getByText('0s')).toBeTruthy()
  view.rerender(<Sheet members={['Aria', 'Nicole']} name={name} />)
  expect(view.container.textContent).toContain('Collaborative Stage active')
  expect(view.getByText('Corruption duration increase')).toBeTruthy()
  expect(view.getByText('3s')).toBeTruthy()
})

// 3.4 tooltips_gen.json:392–393 (original Anomaly), char_Aria_gen.json:221–227
// (+3s), #141 (10s), and Ether_System (450% + 62.5% per half second).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/BuffTemplateTb.json#L151-L187
// Level 1, no DEF or RES. ATK and base AP from stats/Data/Characters/{Aria,Nicole}.json.
// Aria’s 116 AP plus 45 AP at Core 0 (char_Aria_gen.json:192) gives 161 AP.
it.each(['Aria', 'Nicole'] as const)(
  'matches %s’s Ether Disorder tooltip, calculator and Optimize through both expiries',
  (source) => {
    const name = 'disorderDmgInst_ether'
    const direct = read(
      formulaCatalog[source]![name].dims.anomalyDmg!,
      undefined
    )
    const factor = source === 'Nicole' ? 93 * 0.93 : 124 * 1.61
    const view = render(<Sheet members={[source]} name={name} />)
    expect(view.getByText('Ether Disorder Damage')).toBeTruthy()
    function check(members: CharacterKey[], times: [number, number, number][]) {
      view.rerender(<Sheet members={members} name={name} />)
      for (const [elapsed, remaining, percent] of times) {
        const slider = view.getByRole('slider', {
          name: 'Elapsed Anomaly time (s)',
        })
        fireEvent.change(slider, { target: { value: String(elapsed) } })
        expect(view.container.textContent).toContain(
          `Remaining Time ${remaining}s`
        )
        expect(view.container.textContent).toContain(
          `DMG Multiplier ${percent}%`
        )
        const calc = calculator(members, [
          conditionalEntries(
            'anomaly',
            source,
            null
          )('anomTimePassed', elapsed),
        ])
        const damage = calc.compute(direct).val
        expect(damage).toBeCloseTo((factor * percent) / 100, 8)
        expect(Number(view.getByRole('status').textContent)).toBeCloseTo(
          damage,
          8
        )
      }
    }
    check(
      [source],
      [
        [9, 1, 575],
        [10, 0, 450],
        [11, 0, 450],
      ]
    )
    check(
      [source, source === 'Aria' ? 'Nicole' : 'Aria'],
      [
        [9, 4, 950],
        [10, 3, 825],
        [11, 2, 700],
        [12, 1, 575],
        [13, 0, 450],
        [14, 0, 450],
      ]
    )
  }
)

// 3.4, #310. Level 1 ATK and AP from stats/Data/Characters/{Sunbringer,Soldier11}.json.
// Soldier 11's Additional Ability (abilityParams[1]) grants 10% Fire DMG here.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/FileCfg/BuffTemplateTb.json#L41-L76
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/FileCfg/BuffTemplateTb.json#L596-L631
it.each([
  ['Sunbringer', 'Soldier11', 101 * 0.77, 450],
  ['Soldier11', 'Sunbringer', 128 * 0.93 * 1.1, 950],
] as const)(
  'uses %s’s own Burn for Fire Disorder on a shared Fire squad',
  (source, teammate, factor, atFiveSeconds) => {
    const view = render(
      <Sheet members={[source, teammate]} name="disorderDmgInst_fire" />
    )
    for (const [elapsed, percent] of [
      [5, atFiveSeconds],
      [10, 450],
    ]) {
      const slider = view.getByRole('slider', {
        name: 'Elapsed Anomaly time (s)',
      })
      fireEvent.change(slider, { target: { value: String(elapsed) } })
      expect(view.container.textContent).toContain(`DMG Multiplier ${percent}%`)
      if (source === 'Sunbringer')
        expect(view.container.textContent).not.toContain('Remaining Time')
      expect(Number(view.getByRole('status').textContent)).toBeCloseTo(
        (factor * percent) / 100,
        8
      )
    }
  }
)

it('compares both application orders with the Fire Vortex Optimize target and tooltip', () => {
  const view = render(<Sheet />)
  function setElapsed(value: string) {
    const slider = view.getByRole('slider', {
      name: 'Elapsed Anomaly time (s)',
    }) as HTMLInputElement
    fireEvent.change(slider, { target: { value } })
    expect(slider.checkValidity()).toBe(true)
  }
  setElapsed('5')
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
  // 5.88 s of Burn left, as in #285 Run C.
  setElapsed('4.12')
  check('1450', '5.500', 1726.08)
})

// 3.4 MonsterElementAbnormalTemplateTb Wind rows (30000 ms) and Roxy's
// Additional Ability (+20s with another Attack, Rupture or Armorer agent),
// cited in formula/src/data/common/vortexTiming.ts. Soldier11's Vortex is Fire.
it('shows Windswept lasting longer only while Roxy’s Additional Ability is active', () => {
  const name = 'vortexDmgInst_ether'
  const view = render(<Sheet members={['Nicole']} name={name} />)
  expect(view.getByText('Windswept lasts 30s.')).toBeTruthy()
  view.rerender(<Sheet members={['Nicole', 'Roxy']} name={name} />)
  expect(view.getByText('Windswept lasts 30s.')).toBeTruthy()
  view.rerender(<Sheet members={['Soldier11', 'Roxy']} />)
  expect(view.getByText('Windswept lasts 50s.')).toBeTruthy()
})
