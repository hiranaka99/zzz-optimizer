import {
  CustomNumberInput,
  NumberInputLazy,
  TextFieldLazy,
} from '@genshin-optimizer/common/ui'
import { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalsDisplay,
  ConditionalValuesContext,
  SetConditionalContext,
  type SetConditionalFunc,
} from '@genshin-optimizer/game-opt/sheet-ui'
import {
  compileTagMapKeys,
  compileTagMapValues,
  constant,
} from '@genshin-optimizer/pando/engine'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { type PropsWithChildren, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import {
  openBuildsTab,
  renderOptimize,
  setupAnby,
  targetTurboVolt,
  trackRenders,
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

it('requests a decimal keypad for fractions and commits a decimal comma on blur', () => {
  const save = vi.fn()
  const view = render(<NumberInputLazy value={0} onChange={save} />)
  const field = screen.getByRole<HTMLInputElement>('textbox')
  expect(field.inputMode).toBe('numeric')
  view.rerender(<NumberInputLazy float value={0} onChange={save} />)
  expect(field.inputMode).toBe('decimal')
  fireEvent.change(field, { target: { value: '1,5' } })
  expect(save).not.toHaveBeenCalled()
  fireEvent.blur(field)
  expect(save.mock.calls).toEqual([[1.5]])
  expect(field.value).toBe('1.5')
})

// #447. `render` and `fireEvent` flush effects, so this renders without them to
// edit the field after it is in the page and before any effect has run.
it.each([{ Input: NumberInputLazy }, { Input: CustomNumberInput }])(
  'keeps a number typed as soon as $Input.name appears, then follows its value',
  async ({ Input }) => {
    const save = vi.fn()
    const container = document.body.appendChild(document.createElement('div'))
    const field = () => container.querySelector('input')
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false)
    const root = createRoot(container)
    const show = (value: number) =>
      root.render(
        <ThemeProvider theme={theme}>
          <Input value={value} onChange={save} />
        </ThemeProvider>
      )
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
  }
)

it('moves the target ring from formula rows to a stat without repainting unrelated fields', async () => {
  const { database } = setupAnby({})
  targetTurboVolt(database)
  const renderRow = vi.fn()
  const view = await renderOptimize(
    database,
    false,
    trackRenders('MuiListItem', renderRow)
  )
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
    database.teams.setTargetHit('Anby', {
      sheet: 'stat',
      name: 'pen',
      dim: 'final',
    })
  })
  expect(rings().map((row) => row.dataset['stat'])).toEqual(['pen'])
  expect(renderRow.mock.calls.length).toBeLessThanOrEqual(2)
  act(() => {
    database.teams.setTargetHit('Anby', {
      sheet: 'Anby',
      name: 'standardDmgInst',
      dim: 'standardDmg',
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
})

it('keeps the enemy editor stable across unrelated conditional edits', async () => {
  const { database } = setupAnby({})
  const renderEnemy = vi.fn()
  await renderOptimize(
    database,
    false,
    trackRenders(
      'MuiTextField',
      renderEnemy,
      ({ label }) => label === 'Enemy DEF'
    )
  )
  expect(renderEnemy).toHaveBeenCalled()
  renderEnemy.mockClear()
  act(() => {
    database.teams.setConditional('Anby', 'enemy', 'isStunned', 'Anby', null, 1)
  })
  expect(renderEnemy).not.toHaveBeenCalled()
  act(() => {
    database.teams.set('Anby', { enemyDef: 42 })
  })
  expect(screen.getByLabelText<HTMLInputElement>('Enemy DEF').value).toBe('42')
})

it('holds Setup fields and draft notes while conditionals change on Optimize', async () => {
  const { database } = setupAnby({})
  const renderRow = vi.fn()
  targetTurboVolt(database)
  await renderOptimize(database, false, trackRenders('MuiListItem', renderRow))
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
    database.teams.setConditional('Anby', 'enemy', 'isStunned', 'Anby', null, 1)
  })
  expect(renderRow).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('tab', { name: 'Setup' }))
  expect(
    screen.getByRole('tab', { name: 'Setup', selected: true })
  ).toBeTruthy()
  expect(notes().value).toBe('draft')
  expect(hit()).not.toEqual(initial)
  expect(renderRow).toHaveBeenCalled()
})

const keys = compileTagMapKeys([{ category: 'q', values: new Set(['atk']) }])
const anbyTag = { src: 'Anby', dst: 'Anby' }
const calc = new Calculator(
  keys,
  compileTagMapValues(keys, [{ tag: { q: 'atk' }, value: constant(17) }])
)

function Conditionals({
  condKey,
  value = 1,
  set,
  calculator = calc,
  testTheme = theme,
  children,
}: PropsWithChildren<{
  condKey: string
  value?: number
  set?: SetConditionalFunc
  calculator?: Calculator
  testTheme?: typeof theme
}>) {
  const values = value
    ? [{ sheet: 'Anby', condKey, src: 'Anby', dst: null, condValue: value }]
    : []
  return (
    <ThemeProvider theme={testTheme}>
      <CalcContext.Provider value={calculator}>
        <ConditionalValuesContext.Provider value={values}>
          {set ? (
            <TagContext.Provider value={anbyTag}>
              <SetConditionalContext.Provider value={set}>
                {children}
              </SetConditionalContext.Provider>
            </TagContext.Provider>
          ) : (
            children
          )}
        </ConditionalValuesContext.Provider>
      </CalcContext.Provider>
    </ThemeProvider>
  )
}

it('evaluates conditional options only when opened and returns focus on Escape', async () => {
  const label = vi.fn(
    (_: Calculator, index: number) => ['Default', 'Zero', 'One'][index]
  )
  const set = vi.fn()
  function Editor() {
    const [value, setValue] = useState(0)
    return (
      <Conditionals
        condKey="test"
        value={value}
        set={(...args) => {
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
      </Conditionals>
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
  const renderSibling = vi.fn()
  const testTheme = trackRenders(
    'MuiButton',
    renderSibling,
    ({ children }) => Array.isArray(children) && children.includes('Sibling')
  )
  const sibling = {
    metadata: { type: 'bool', sheet: 'Anby', name: 'other' } as const,
    label: 'Sibling',
  }
  const show = (enabled: boolean) => (
    <Conditionals
      condKey="one"
      value={enabled ? 1 : 0}
      testTheme={testTheme}
      calculator={new Calculator(keys, compileTagMapValues(keys, []))}
    >
      <ConditionalsDisplay conditional={sibling} />
      <ConditionalsDisplay
        conditional={{
          metadata: { type: 'bool', sheet: 'Anby', name: 'one' },
          label: 'First',
        }}
      />
    </Conditionals>
  )
  const view = render(show(false))
  expect(renderSibling).toHaveBeenCalled()
  renderSibling.mockClear()
  view.rerender(show(true))
  expect(renderSibling).not.toHaveBeenCalled()
})

it('keeps an unrelated conditional label stable and applies toggles to the right member', () => {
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
    <Conditionals condKey={condKey} set={set}>
      <ConditionalsDisplay conditional={conditional} />
    </Conditionals>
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
