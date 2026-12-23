import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { fireEvent, render } from '@testing-library/react'
import { beforeAll, expect, it, vi } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Seed_gen.json'
import english from '../../../localization/assets/locales/en/char_Seed.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows, section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Seed'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Seed_gen', generated)
  i18n.addResourceBundle('en', 'char_Seed', english)
})

const seedSheet = (
  mindscape: number,
  energy_consumed: number,
  update?: SetConditionalFunc
) =>
  render(
    <VelinaSheet
      main={key}
      calc={calc(key, { mindscape, conds: { energy_consumed } })}
      values={[
        {
          sheet: key,
          condKey: 'energy_consumed',
          src: key,
          dst: null,
          condValue: energy_consumed,
        },
      ]}
      update={update}
    >
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )

const m2 = '"Light Absorption Technique"'
const slaughterBonus = 'Basic Attack: Falling Petals - Slaughter DMG Bonus'

// HakushinData c89ce79, character/1461.json, Talent 2
it('sets the Energy consumed up to 120 for up to 120% DMG Bonus on Slaughter', () => {
  const update = vi.fn()
  const view = seedSheet(2, 120, update)
  expect(rows(view, slaughterBonus)).toEqual([{ section: m2, value: 120 }])

  const slider = view.getByRole('slider', {
    name: 'Energy consumed by EX Special Attack: Raining Iron Petals (0–120)',
  })
  expect(section(view, slider)).toBe(m2)
  expect(slider.getAttribute('min')).toBe('0')
  expect(slider.getAttribute('max')).toBe('120')
  fireEvent.change(slider, { target: { value: 85 } })
  expect(update).toHaveBeenLastCalledWith(key, 'energy_consumed', key, null, 85)
})

// HakushinData c89ce79, character/1461.json, Talent 6
it('names all 3 laser beams on the Mindscape 6 damage row', () => {
  const view = seedSheet(6, 0)
  const title = view.getByText('DMG of all 3 laser beams (3 × 165% of ATK)')
  expect(section(view, title)).toBe('"Theory of the Heart"')
  expect(title.closest('li')).not.toBeNull()
})
