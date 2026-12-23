import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { fireEvent, render } from '@testing-library/react'
import { beforeAll, expect, it, vi } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_AstraYao_gen.json'
import english from '../../../localization/assets/locales/en/char_AstraYao.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'AstraYao'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_AstraYao_gen', generated)
  i18n.addResourceBundle('en', 'char_AstraYao', english)
})

/** Astra Yao's sheet at level 60 and Core F, with her saved settings */
const astraSheet = (
  conds: Record<string, number>,
  update?: SetConditionalFunc
) => (
  <VelinaSheet
    main={key}
    calc={calc(key, { conds })}
    values={Object.entries(conds).map(([condKey, condValue]) => ({
      sheet: key,
      condKey,
      src: key,
      dst: null,
      condValue,
    }))}
    update={update}
  >
    <CharMechanicsGroupedDisplay charKey={key} />
  </VelinaSheet>
)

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
