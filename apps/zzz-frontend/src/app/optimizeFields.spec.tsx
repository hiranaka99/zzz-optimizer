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
import { act, fireEvent, render, screen } from '@testing-library/react'
import { createInstance } from 'i18next'
import { useContext } from 'react'
import { I18nextProvider } from 'react-i18next'
import { expect, it, vi } from 'vitest'
import {
  openBuildsTab,
  renderOptimize,
  setupAnby,
  targetTurboVolt,
} from './optimizeTestUtils'

it('moves the target ring from formula rows to a stat without repainting unrelated fields', async () => {
  const { database } = setupAnby({})
  targetTurboVolt(database)
  const renderRow = vi.fn()
  const view = await renderOptimize(database, false, trackFields(renderRow))
  const rings = () =>
    Array.from(view.container.querySelectorAll('li')).filter((row) =>
      getComputedStyle(row).boxShadow.includes('0, 200, 0')
    )
  const hits = rings()
  expect(hits).toHaveLength(2) // stat catalog and Character Mechanics
  expect(hits.some((row) => row.textContent.includes('1st-Hit'))).toBe(true)
  expect(renderRow.mock.calls.length).toBeGreaterThan(10)
  renderRow.mockClear()
  act(() => {
    database.teams.setFrame0('Anby', {
      ref: { sheet: 'stat', name: 'pen', dim: 'final' },
    })
  })
  expect(rings().map((row) => row.dataset['stat'])).toEqual(['pen'])
  expect(renderRow.mock.calls.length).toBeLessThanOrEqual(2)
  act(() => {
    database.teams.setFrame0('Anby', {
      ref: { sheet: 'Anby', name: 'standardDmgInst', dim: 'standardDmg' },
    })
  })
  const damage = rings()
  expect(damage.length).toBeGreaterThan(0)
  renderRow.mockClear()
  fireEvent.click(
    screen.getByRole('button', { name: 'Aftershock', pressed: false })
  )
  expect(rings()).toEqual(damage)
  expect(renderRow.mock.calls.length).toBeLessThanOrEqual(1)
}, 20000)

function trackFields(renderRow: () => void): typeof theme {
  return {
    ...theme,
    components: {
      ...theme.components,
      MuiListItem: {
        styleOverrides: {
          root: () => {
            renderRow()
            return {}
          },
        },
      },
    },
  }
}

it('keeps teammate slots stable when only the target changes', async () => {
  const { database } = setupAnby({})
  const renderSlot = vi.fn()
  await renderOptimize(database, false, {
    ...theme,
    components: {
      ...theme.components,
      MuiButton: {
        styleOverrides: {
          root: ({ ownerState }) => {
            if (ownerState.children === 'Add First Teammate') renderSlot()
            return {}
          },
        },
      },
    },
  })
  expect(renderSlot).toHaveBeenCalled()
  renderSlot.mockClear()
  act(() => targetTurboVolt(database))
  expect(renderSlot).not.toHaveBeenCalled()
}, 20000)

it('holds Setup fields and draft notes while conditionals change on Optimize', async () => {
  const { database } = setupAnby({})
  const renderRow = vi.fn()
  targetTurboVolt(database)
  await renderOptimize(database, false, trackFields(renderRow))
  const hit = () =>
    screen
      .getAllByText(/1st-Hit/)
      .map((text) => text.closest('li')?.textContent)
  const initial = hit()
  const notes = () =>
    screen.getByPlaceholderText<HTMLTextAreaElement>(/Write some notes/)
  fireEvent.change(notes(), { target: { value: 'draft' } })
  await openBuildsTab(screen.getByRole('tab', { name: 'Optimize & Builds' }))
  renderRow.mockClear()
  act(() => {
    database.teams.setFrameConditional(
      'Anby',
      0,
      'enemy',
      'isStunned',
      'Anby',
      null,
      1
    )
  })
  expect(renderRow).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('tab', { name: 'Setup' }))
  expect(
    screen.getByRole('tab', { name: 'Setup', selected: true })
  ).toBeTruthy()
  expect(notes().value).toBe('draft')
  expect(hit()).not.toEqual(initial)
  expect(renderRow).toHaveBeenCalled()
}, 20000)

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
