import { Calculator } from '@genshin-optimizer/game-opt/engine'
import {
  CalcContext,
  DebugReadContext,
  DebugReadProvider,
  useSetDebugTarget,
} from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalsDisplay,
  ConditionalValuesContext,
  FormulaTextContext,
  SetConditionalContext,
  SrcDstDisplayContext,
  TagFieldDisplay,
} from '@genshin-optimizer/game-opt/sheet-ui'
import {
  compileTagMapKeys,
  compileTagMapValues,
  constant,
  DebugCalculator,
  read,
} from '@genshin-optimizer/pando/engine'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { fireEvent, render, screen } from '@testing-library/react'
import { createInstance } from 'i18next'
import { useContext } from 'react'
import { I18nextProvider } from 'react-i18next'
import { expect, it, vi } from 'vitest'

const keys = compileTagMapKeys([{ category: 'q', values: new Set(['atk']) }])
class SheetCalculator extends Calculator {
  override toDebug() {
    return new DebugCalculator(this)
  }
}
const calc = new SheetCalculator(
  keys,
  compileTagMapValues(keys, [{ tag: { q: 'atk' }, value: constant(17) }])
)

it('shows formula details on focus or hover and dismisses them on blur or leave', async () => {
  const i18n = createInstance()
  await i18n.init({
    lng: 'de',
    resources: { de: { ui: { formulaDetails: 'Formeldetails' } } },
  })
  const formula = vi.fn(() => ({
    name: 'Attack',
    formula: 'Base attack = 17',
    sheet: undefined,
    deps: [],
    prec: 0,
  }))
  render(
    <ThemeProvider theme={theme}>
      <CalcContext.Provider value={calc}>
        <FormulaTextContext.Provider value={formula}>
          <I18nextProvider i18n={i18n}>
            <TagFieldDisplay
              field={{ title: 'Attack', fieldRef: { q: 'atk' } }}
            />
          </I18nextProvider>
        </FormulaTextContext.Provider>
      </CalcContext.Provider>
    </ThemeProvider>
  )
  expect(formula).not.toHaveBeenCalled()
  const help = screen.getByLabelText('Formeldetails')
  fireEvent.focus(help)
  expect((await screen.findByRole('tooltip')).textContent).toContain(
    'Base attack = 17'
  )
  fireEvent.blur(help)
  expect(screen.queryByRole('tooltip')).toBeNull()
  fireEvent.mouseEnter(help)
  expect((await screen.findByRole('tooltip')).textContent).toContain(
    'Base attack = 17'
  )
  fireEvent.mouseLeave(help)
  expect(screen.queryByRole('tooltip')).toBeNull()
})

it('opens the debug dialog without rendering setter-only field controls', () => {
  const renderControl = vi.fn()
  function FieldControl() {
    useSetDebugTarget()
    renderControl()
    return null
  }
  function OpenDebug() {
    const { setTarget } = useContext(DebugReadContext)
    return (
      <button
        type="button"
        onClick={() => setTarget({ read: read({ q: 'atk' }), tag: {} })}
      >
        Inspect
      </button>
    )
  }
  render(
    <ThemeProvider theme={theme}>
      <CalcContext.Provider value={calc}>
        <DebugReadProvider>
          <OpenDebug />
          <FieldControl />
        </DebugReadProvider>
      </CalcContext.Provider>
    </ThemeProvider>
  )
  fireEvent.click(screen.getByText('Inspect'))
  expect(screen.getByText('Debug formula for atk')).toBeTruthy()
  expect(renderControl).toHaveBeenCalledOnce()
})

it('keeps an unrelated conditional label stable and applies toggles to the right member', () => {
  const members = { srcDisplay: { Anby: 'Anby' }, dstDisplay: { Anby: 'Anby' } }
  const set = vi.fn()
  const label = vi.fn(() => 'After third basic attack')
  const conditional = {
    metadata: {
      type: 'bool',
      sheet: 'Anby',
      name: 'core_after3rdBasic',
    } as const,
    label,
  }
  const show = (condKey: string) => (
    <ThemeProvider theme={theme}>
      <CalcContext.Provider value={calc}>
        <SrcDstDisplayContext.Provider value={members}>
          <SetConditionalContext.Provider value={set}>
            <ConditionalValuesContext.Provider
              value={[
                {
                  sheet: 'Anby',
                  condKey,
                  condValue: 1,
                  src: 'Anby',
                  dst: null,
                },
              ]}
            >
              <ConditionalsDisplay conditional={conditional} />
            </ConditionalValuesContext.Provider>
          </SetConditionalContext.Provider>
        </SrcDstDisplayContext.Provider>
      </CalcContext.Provider>
    </ThemeProvider>
  )
  const view = render(show('m1After4thBasicHit'))
  const toggle = () =>
    fireEvent.click(
      screen.getByRole('button', { name: 'After third basic attack' })
    )
  view.rerender(show('m6ChargeConsumed'))
  expect(label).toHaveBeenCalledOnce()
  toggle()
  expect(set).toHaveBeenLastCalledWith(
    'Anby',
    'core_after3rdBasic',
    'Anby',
    null,
    1
  )
  view.rerender(show('core_after3rdBasic'))
  toggle()
  expect(set).toHaveBeenLastCalledWith(
    'Anby',
    'core_after3rdBasic',
    'Anby',
    null,
    0
  )
})
