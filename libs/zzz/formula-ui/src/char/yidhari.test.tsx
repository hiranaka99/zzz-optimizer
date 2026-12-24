import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { own, ownBuff } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { fireEvent, render } from '@testing-library/react'
import { beforeAll, expect, it, vi } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Yidhari_gen.json'
import english from '../../../localization/assets/locales/en/char_Yidhari.json'
import { calc, type Setup } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows, section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Yidhari'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Yidhari_gen', generated)
  i18n.addResourceBundle('en', 'char_Yidhari', english)
})

/** Yidhari's sheet at level 60, Core F and 20,000 final Max HP */
const yidhariSheet = (setup: Setup, update?: SetConditionalFunc) => {
  const hp = calc(key, setup).compute(own.final.hp).val
  return render(
    <VelinaSheet
      main={key}
      calc={calc(key, {
        ...setup,
        member: [ownBuff.combat.hp.add(20_000 - hp)],
      })}
      values={Object.entries(setup.conds ?? {}).map(([condKey, condValue]) => ({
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
}

const crushingStrike = 'Basic Attack: Crushing Strike'

// HakushinData c89ce79, character/1051.json:261, :934, :944 and :1931
it('shows each heal under its skill and Mindscape 1', () => {
  const view = yidhariSheet({ mindscape: 1, conds: { missingHp: 75 } })
  const heals = (title: string) =>
    view.getAllByText(title).map((el) => ({
      section: section(view, el),
      row: el.closest('li')?.textContent,
    }))
  expect(heals('Basic Attack: Crushing Strike 3rd-Hit Healing')).toEqual([
    {
      section: crushingStrike,
      row: 'Basic Attack: Crushing Strike 3rd-Hit Healing2000',
    },
  ])
  expect(heals('EX Special Attack: Frost Coil Healing')).toEqual([
    {
      section: 'EX Special Attack: Frost Coil',
      row: 'EX Special Attack: Frost Coil Healing4950',
    },
  ])
  expect(heals('EX Special Attack: Glacial Crush Healing')).toEqual([
    {
      section: 'EX Special Attack: Glacial Crush',
      row: 'EX Special Attack: Glacial Crush Healing4950',
    },
  ])
  expect(heals('Chained EX Special Attack: Glacial Crush Healing')).toEqual([
    {
      section: 'The Past Lost Beneath the Abyss',
      row: 'Chained EX Special Attack: Glacial Crush Healing9900',
    },
  ])
})

// HakushinData c89ce79, character/1051.json:266
it('sets the charge up to 100% for up to 30% DMG Bonus on the 3rd hit', () => {
  const update = vi.fn()
  const view = yidhariSheet({ conds: { crushingStrikeCharge: 100 } }, update)
  expect(rows(view, '3rd-Hit DMG Bonus')).toEqual([
    { section: crushingStrike, value: 30 },
  ])

  const slider = view.getByRole('slider', {
    name: 'Charge% from Basic Attack: Frostbite Embrace (level 2 starts at 54%, level 3 at 100%)',
  })
  expect(section(view, slider)).toBe(crushingStrike)
  expect(slider.getAttribute('max')).toBe('100')
  fireEvent.change(slider, { target: { value: 54 } })
  expect(update).toHaveBeenLastCalledWith(
    key,
    'crushingStrikeCharge',
    key,
    null,
    54
  )
})

it('accepts missing HP up to 75%', () => {
  const update = vi.fn()
  const view = yidhariSheet({}, update)
  const sliders = view.getAllByRole('slider', { name: 'Missing HP%' })
  for (const slider of sliders)
    expect(slider.getAttribute('max'), section(view, slider) ?? '').toBe('75')
  fireEvent.change(sliders[0], { target: { value: 75 } })
  expect(update).toHaveBeenLastCalledWith(key, 'missingHp', key, null, 75)
})

// HakushinData c89ce79, character/1051.json:1949
it('shows the Mindscape 4 Max HP in Ether Veil: Wellspring', () => {
  const view = yidhariSheet({ mindscape: 4, conds: { etherVeil: 1 } })
  expect(
    rows(view, 'Max HP while Yidhari is inside any Ether Veil: Wellspring')
  ).toEqual([{ section: 'Blooming in Silence', value: 5 }])
})
