import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { fireEvent, render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Sheet, section, setupSheets } from './sheetTestUtils'

const key = 'AstraYao'

setupSheets(key)

/** Astra Yao's sheet at level 60 and Core F, with her saved settings */
const astraSheet = (
  conds: Record<string, number>,
  update?: SetConditionalFunc
) => <Sheet agent={key} setup={{ conds }} update={update} />

const corePassive = 'Core Passive: "Graceful Andante"'

it('shows the Core Passive ATK under its own toggle, not under Idyllic Cadenza', () => {
  const update = vi.fn()
  const view = render(astraSheet({}, update))
  const toggle = () =>
    view.getByRole('button', { name: 'Graceful Andante ATK buff is active' })
  /** The section and value of each ATK row */
  const atkRows = () =>
    view.queryAllByText('Combat ATK').map((el) => ({
      section: section(view, el),
      value: Number(el.closest('li')!.textContent!.match(/[\d.]+$/)?.[0]),
    }))
  expect(section(view, toggle())).toBe(corePassive)
  expect(atkRows()).toEqual([])
  fireEvent.click(toggle())
  expect(update).toHaveBeenCalledWith(key, 'graceful_andante', key, null, 1)

  view.rerender(astraSheet({ graceful_andante: 1 }))
  expect(section(view, toggle())).toBe(corePassive)
  // 35% of her 715.77 initial ATK
  expect(atkRows()).toEqual([{ section: corePassive, value: 250.52 }])

  view.rerender(astraSheet({ idyllic_cadenza: 1 }))
  expect(atkRows()).toEqual([])
})
