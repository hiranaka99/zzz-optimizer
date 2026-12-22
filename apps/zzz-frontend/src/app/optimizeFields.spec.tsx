import {
  CustomNumberInput,
  NumberInputLazy,
  TextFieldLazy,
} from '@genshin-optimizer/common/ui'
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
import { useContext, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { I18nextProvider } from 'react-i18next'
import { expect, it, vi } from 'vitest'
import {
  openBuildsTab,
  renderOptimize,
  setupAnby,
  targetTurboVolt,
} from './optimizeTestUtils'

it('saves edited fields on Enter or blur and skips unchanged or clamped values', () => {
  const save = vi.fn()
  const view = render(
    <ThemeProvider theme={theme}>
      <NumberInputLazy
        value={5}
        onChange={save}
        slotProps={{ htmlInput: { max: 5 } }}
      />
      <CustomNumberInput value={5} onChange={save} inputProps={{ max: 5 }} />
      <TextFieldLazy value="five" onChange={save} />
    </ThemeProvider>
  )
  const fields = Array.from(view.container.querySelectorAll('input'))
  expect(fields).toHaveLength(3)
  fields.forEach((field) => fireEvent.blur(field))
  for (const field of fields.slice(0, 2)) {
    fireEvent.change(field, { target: { value: '6' } })
    fireEvent.blur(field)
    expect(field.value).toBe('5')
  }
  expect(save).not.toHaveBeenCalled()
  fields.forEach((field) => {
    fireEvent.change(field, { target: { value: '4' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    fireEvent.change(field, { target: { value: '3' } })
    fireEvent.blur(field)
  })
  expect(save.mock.calls).toEqual([[4], [3], [4], [3], ['4'], ['3']])
})

// #447. `render` and `fireEvent` flush effects, so this renders without them to
// edit the field after it is in the page and before any effect has run.
it('keeps a number typed as soon as the field appears, then follows its value', async () => {
  const save = vi.fn()
  const container = document.body.appendChild(document.createElement('div'))
  const field = () => container.querySelector('input')
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false)
  const root = createRoot(container)
  const show = (value: number) =>
    root.render(<NumberInputLazy value={value} onChange={save} />)
  try {
    const edited = new Promise<void>((resolve) => {
      const observer = new MutationObserver(() => {
        const input = field()
        if (!input) return
        observer.disconnect()
        fireEvent.change(input, { target: { value: '0' } })
        fireEvent.blur(input)
        resolve()
      })
      observer.observe(container, { childList: true })
    })
    show(100)
    await edited
    await vi.waitFor(() => expect(save.mock.calls).toEqual([[0]]))
    expect(field()?.value).toBe('0')
    flushSync(() => show(0))
    flushSync(() => show(42))
    expect(field()?.value).toBe('42')
  } finally {
    root.unmount()
    container.remove()
    vi.unstubAllGlobals()
  }
})

it('moves the target ring from formula rows to a stat without repainting unrelated fields', async () => {
  const { database } = setupAnby({})
  targetTurboVolt(database)
  const renderRow = vi.fn()
  const view = await renderOptimize(database, false, trackFields(renderRow))
  // jsdom has the layout of a phone, which starts with the sheet closed
  fireEvent.click(screen.getByRole('button', { name: 'Show stats' }))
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

it('keeps the enemy editor stable across unrelated conditional edits', async () => {
  const { database } = setupAnby({})
  const renderEnemy = vi.fn()
  await renderOptimize(database, false, {
    ...theme,
    components: {
      ...theme.components,
      MuiTextField: {
        styleOverrides: {
          root: ({ ownerState }) => {
            if (ownerState.label === 'Enemy Lvl') renderEnemy()
            return {}
          },
        },
      },
    },
  })
  expect(renderEnemy).toHaveBeenCalled()
  renderEnemy.mockClear()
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
  expect(renderEnemy).not.toHaveBeenCalled()
  act(() => {
    database.teams.set('Anby', { enemyLvl: 42 })
  })
  expect(screen.getByLabelText<HTMLInputElement>('Enemy Lvl').value).toBe('42')
}, 20000)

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
    resources: { de: { ui: { formula: 'Formel' } } },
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
  const help = screen.getByLabelText('Formel')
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

it('evaluates conditional options only when opened and returns focus on Escape', async () => {
  const label = vi.fn(
    (_: Calculator, index: number) => ['Default', 'Zero', 'One'][index]
  )
  const set = vi.fn()
  function Editor() {
    const [value, setValue] = useState(0)
    return (
      <ThemeProvider theme={theme}>
        <CalcContext.Provider value={calc}>
          <ConditionalValuesContext.Provider
            value={
              value
                ? [
                    {
                      sheet: 'Anby',
                      condKey: 'test',
                      src: 'Anby',
                      dst: null,
                      condValue: value,
                    },
                  ]
                : []
            }
          >
            <SrcDstDisplayContext.Provider
              value={{
                srcDisplay: { Anby: 'Anby' },
                dstDisplay: { Anby: 'Anby' },
              }}
            >
              <SetConditionalContext.Provider
                value={(...args) => {
                  set(...args)
                  setValue(args[4])
                }}
              >
                <ConditionalsDisplay
                  conditional={{
                    metadata: {
                      sheet: 'Anby',
                      name: 'test',
                      type: 'list',
                      list: ['0', '1'],
                    },
                    label,
                  }}
                />
              </SetConditionalContext.Provider>
            </SrcDstDisplayContext.Provider>
          </ConditionalValuesContext.Provider>
        </CalcContext.Provider>
      </ThemeProvider>
    )
  }
  render(<Editor />)
  const trigger = screen.getByRole('button', { name: 'Default' })
  expect(label.mock.calls.map(([, index]) => index)).toEqual([0])
  await act(async () => {
    fireEvent.click(trigger)
  })
  const first = screen.getByRole('menuitem', { name: 'Zero' })
  expect(document.activeElement).toBe(first)
  await act(async () => {
    fireEvent.keyDown(first, { key: 'Escape' })
  })
  expect(screen.queryByRole('menu')).toBeNull()
  expect(document.activeElement).toBe(trigger)
  await act(async () => {
    fireEvent.click(trigger)
  })
  await act(async () => {
    fireEvent.click(screen.getByRole('menuitem', { name: 'One' }))
  })
  expect(set).toHaveBeenCalledWith('Anby', 'test', 'Anby', null, 2)
  expect(
    document.activeElement === screen.getByRole('button', { name: 'One' })
  ).toBe(true)
  expect(screen.queryByRole('menu')).toBeNull()
})

it('updates a conditional without repainting sibling controls when the calculator changes', () => {
  const members = { srcDisplay: { Anby: 'Anby' }, dstDisplay: { Anby: 'Anby' } }
  const renderSibling = vi.fn()
  const testTheme = {
    ...theme,
    components: {
      ...theme.components,
      MuiButton: {
        styleOverrides: {
          root: ({
            ownerState,
          }: {
            ownerState: { children?: React.ReactNode }
          }) => {
            if (
              Array.isArray(ownerState.children) &&
              ownerState.children.includes('Sibling')
            )
              renderSibling()
            return {}
          },
        },
      },
    },
  }
  const sibling = {
    metadata: { type: 'bool', sheet: 'Anby', name: 'other' } as const,
    label: 'Sibling',
  }
  const show = (enabled: boolean) => (
    <ThemeProvider theme={testTheme}>
      <CalcContext.Provider
        value={new SheetCalculator(keys, compileTagMapValues(keys, []))}
      >
        <SrcDstDisplayContext.Provider value={members}>
          <ConditionalValuesContext.Provider
            value={
              enabled
                ? [
                    {
                      sheet: 'Anby',
                      condKey: 'one',
                      condValue: 1,
                      src: 'Anby',
                      dst: null,
                    },
                  ]
                : []
            }
          >
            <ConditionalsDisplay conditional={sibling} />
            <ConditionalsDisplay
              conditional={{
                metadata: { type: 'bool', sheet: 'Anby', name: 'one' },
                label: 'First',
              }}
            />
          </ConditionalValuesContext.Provider>
        </SrcDstDisplayContext.Provider>
      </CalcContext.Provider>
    </ThemeProvider>
  )
  const view = render(show(false))
  expect(renderSibling).toHaveBeenCalled()
  renderSibling.mockClear()
  view.rerender(show(true))
  expect(renderSibling).not.toHaveBeenCalled()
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
