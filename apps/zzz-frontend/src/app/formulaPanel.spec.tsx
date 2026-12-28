import { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  FormulaTextContext,
  TagFieldDisplay,
} from '@genshin-optimizer/game-opt/sheet-ui'
import {
  compileTagMapKeys,
  compileTagMapValues,
  constant,
} from '@genshin-optimizer/pando/engine'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { beforeEach, expect, it, vi } from 'vitest'
import { renderOptimize, setupAnby, targetTurboVolt } from './optimizeTestUtils'

const dev = vi.hoisted(() => ({ tools: false }))
vi.mock('@genshin-optimizer/common/util', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  get shouldShowDevComponents() {
    return dev.tools
  },
}))
beforeEach(() => {
  dev.tools = false
})

async function openAnby() {
  const { database } = setupAnby({})
  targetTurboVolt(database)
  await renderOptimize(database, false)
}

const helpIcons = (row: HTMLElement) =>
  within(row).getAllByRole('button', { name: /formula$/ })

const panel = () => screen.getByRole('dialog', { name: 'Formula details' })
/** The panel without the rows that open its stats, which the tooltip lacks. */
const panelFormula = () => {
  const formula = panel().cloneNode(true) as HTMLElement
  for (const row of formula.querySelectorAll('[aria-expanded]')) row.remove()
  return formula.textContent
}
const tooltipText = async () => (await screen.findByRole('tooltip')).textContent

/** Anby's first Basic Attack hit, which shows one damage value. */
const hitRow = () =>
  screen
    .getAllByRole('listitem')
    .find((row) => row.textContent.includes('1st-Hit'))!

/** The browser turns Enter and Space on a focused button into a click. */
function press(button: HTMLElement) {
  act(() => button.focus())
  fireEvent.click(button)
}

async function pressAndWaitForClose(close: () => void) {
  const open = screen.getAllByRole('dialog').length
  close()
  await waitFor(() =>
    expect(screen.queryAllByRole('dialog')).toHaveLength(open - 1)
  )
}
const pressEscape = () =>
  pressAndWaitForClose(() =>
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  )

it('opens the formula in a dialog, closes it by keyboard and returns focus', async () => {
  await openAnby()
  const help = helpIcons(hitRow())[0]
  act(() => help.focus())
  const tooltip = await tooltipText()
  expect(tooltip).toContain('Base DMG')
  expect(tooltip).toContain('DEF Multiplier')

  press(help)
  expect(panelFormula()).toContain(tooltip)
  expect(panel().contains(document.activeElement)).toBe(true)
  expect(screen.queryByRole('tooltip')).toBeNull()

  await pressEscape()
  expect(document.activeElement).toBe(help)
  // The panel was just closed, so nothing else pops up in its place.
  expect(screen.queryByRole('tooltip')).toBeNull()

  press(help)
  await pressAndWaitForClose(() =>
    press(screen.getByRole('button', { name: 'Close' }))
  )
  expect(document.activeElement).toBe(help)

  // Leaving the icon and coming back shows the tooltip again.
  act(() => help.blur())
  act(() => help.focus())
  expect(await tooltipText()).toBe(tooltip)
  act(() => help.blur())
  expect(screen.queryByRole('tooltip')).toBeNull()
  fireEvent.mouseEnter(help)
  expect(await tooltipText()).toBe(tooltip)
  fireEvent.mouseLeave(help)
  expect(screen.queryByRole('tooltip')).toBeNull()
})

it('shows the enemy’s DEF and the Agent’s Level Factor', async () => {
  await openAnby()
  press(helpIcons(hitRow())[0])
  expect(panelFormula()).toMatch(
    /Level Factor 794 \/ \(\s*Level Factor 794 \+ max\(Enemy DEF 953, 0\)\)/
  )
})

it('opens on a tap without showing the tooltip first', async () => {
  await openAnby()
  const help = helpIcons(hitRow())[0]
  // Browsers drop the click when the touched element is replaced on the way,
  // so the touch has to land on the button rather than on its icon.
  expect(getComputedStyle(help.firstElementChild!).pointerEvents).toBe('none')
  // A tap also sends mouse events for pages that only know a mouse.
  fireEvent.pointerEnter(help, { pointerType: 'touch' })
  fireEvent.mouseEnter(help)
  expect(help.getAttribute('aria-describedby')).toBeNull()
  fireEvent.click(help)
  expect(panel()).toBeTruthy()
})

it('opens each formula in a row and moves focus between them by keyboard', async () => {
  await openAnby()
  const row = screen
    .getAllByRole('listitem')
    .find((row) => row.querySelectorAll('[aria-haspopup]').length > 1)!
  const icons = helpIcons(row)
  const seen = new Set<string>()
  for (const help of icons) {
    fireEvent.mouseEnter(help)
    const tooltip = await tooltipText()
    fireEvent.click(help)
    expect(panelFormula()).toContain(tooltip)
    seen.add(tooltip)
    await pressEscape()
    expect(document.activeElement).toBe(help)
  }
  expect(seen.size).toBe(icons.length)
  const [first, second] = icons
  act(() => first.focus())
  fireEvent.keyDown(first, { key: 'ArrowDown' })
  expect(document.activeElement).toBe(second)
  expect(first.tabIndex).toBe(-1)
  expect(second.tabIndex).toBe(0)
})

it('shows only the expanded debug listing', async () => {
  dev.tools = true
  await openAnby()
  const listings = screen.getByRole('button', { name: 'All target listings' })
  const buffs = screen.getByRole('button', { name: 'All target buffs' })
  press(listings)
  expect(screen.getAllByText(/^debug for /).length).toBeGreaterThan(0)
  press(buffs)
  expect(listings.getAttribute('aria-expanded')).toBe('false')
  expect(buffs.getAttribute('aria-expanded')).toBe('true')
  press(buffs)
  expect(screen.queryAllByText(/^debug for /)).toHaveLength(0)
})

it('reaches the debug view from the panel only with developer tools on', async () => {
  dev.tools = true
  await openAnby()
  const help = helpIcons(hitRow())[0]
  press(help)
  const debug = screen.getByRole('button', { name: 'Open debug view' })
  expect(screen.queryByText(/^Debug formula for/)).toBeNull()
  press(debug)
  const modal = screen.getByRole('dialog', { name: /^Debug formula for/ })
  expect(within(modal).getByRole('button', { name: 'Close' })).toBeTruthy()

  // Closing the debug view leads back to the panel, then to the icon.
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  expect(screen.queryByText(/^Debug formula for/)).toBeNull()
  expect(document.activeElement).toBe(debug)
  await pressEscape()
  expect(document.activeElement).toBe(help)

  dev.tools = false
  press(helpIcons(hitRow())[0])
  expect(panel().textContent).not.toMatch(/debug/i)
})

const keys = compileTagMapKeys([{ category: 'q', values: new Set(['atk']) }])
const calc = new Calculator(
  keys,
  compileTagMapValues(keys, [{ tag: { q: 'atk' }, value: constant(17) }])
)

it('builds the formula only when opened, and has no debug button without a debug view', async () => {
  const i18n = createInstance()
  await i18n.init({
    lng: 'de',
    resources: { de: { ui: { formula: 'Formel' } } },
  })
  dev.tools = true
  const formula = vi.fn(() => ({
    name: 'Attack',
    formula: 'Base attack = 17',
    deps: [],
    prec: 0,
  }))
  render(
    <CalcContext.Provider value={calc}>
      <FormulaTextContext.Provider value={formula}>
        <I18nextProvider i18n={i18n}>
          <TagFieldDisplay
            field={{ title: 'Attack', fieldRef: { q: 'atk' } }}
          />
        </I18nextProvider>
      </FormulaTextContext.Provider>
    </CalcContext.Provider>
  )
  expect(formula).not.toHaveBeenCalled()
  fireEvent.click(screen.getByLabelText('Formel'))
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getByText('Base attack = 17')).toBeTruthy()
  expect(dialog.getAllByRole('button')).toHaveLength(1)
})
