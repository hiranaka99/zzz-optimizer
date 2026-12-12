import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import {
  initialCharacterData,
  type TeamConditional,
} from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { fireEvent, render, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Velina_gen.json'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

setupVelinaSheet(['Velina'])

const key = 'Velina'
const label = 'Previous Windswept remaining time (seconds)'
const buildup = 'Wind Anomaly Buildup against Windswept enemies'
const damage = 'New Windswept DMG Bonus'

it('shows fractional seconds and separate bonuses matching the Optimize targets, restored at M6', () => {
  const saved = new Map<string, TeamConditional>()
  const setConditional: SetConditionalFunc = (
    sheet,
    condKey,
    src,
    dst,
    condValue
  ) => {
    if ((sheet !== key && sheet !== 'anomaly') || src !== key || dst !== null)
      throw new Error('Unexpected condition for solo Velina')
    saved.set(condKey, { sheet, condKey, src, dst, condValue })
  }
  function sheetAt(mindscape: number) {
    const active = [...saved.values()]
    const calc = zzzCalculatorWithEntries([
      ...teamData([key]),
      ...withMember(
        key,
        ...charTagMapNodeEntries({
          ...initialCharacterData(key),
          promotion: 5,
          mindscape,
        })
      ),
      own.common.critMode.add('avg'),
      enemy.common.def.add(953),
      enemy.common.unstun_.add(1),
      ...active.map(({ sheet, condKey, src, dst, condValue }) =>
        conditionalEntries(sheet, src, dst)(condKey, condValue)
      ),
    ])
    const member = calc.withTag({ src: key, dst: key })
    const targets = member.listFormulas(own.listing.formulas)
    const value = (name: string) =>
      member.compute(targets.find(({ tag }) => tag.name === name)!).val
    const sheet = (
      <VelinaSheet calc={calc} values={active} update={setConditional} />
    )
    return {
      sheet,
      damage: value('anomalyDmgInst'),
      buildup: value('anomalyBuildupInst'),
    }
  }
  const base = sheetAt(6)
  const view = render(base.sheet)
  function checkDescriptions() {
    for (const { name } of Object.values(generated.mindscapes))
      expect(view.getByText(name)).toBeTruthy()
    expect(view.container.textContent).not.toMatch(
      /char_Velina|\{\{|placeholder|dummy/i
    )
  }
  checkDescriptions()
  const field = (name: string) => within(view.getByText(name).closest('li')!)
  expect(view.getByLabelText(label).getAttribute('value')).toBe('0')
  fireEvent.click(view.getByRole('button', { name: 'Enemy is Windswept' }))
  const first = sheetAt(6)
  view.rerender(first.sheet)
  expect(first.buildup / base.buildup).toBeCloseTo(1.2, 6)
  expect(field(buildup).getByText('20%')).toBeTruthy()
  expect(field(damage).getByText('0%')).toBeTruthy()
  const input = view.getByLabelText(label)
  fireEvent.change(input, { target: { value: '0.5' } })
  fireEvent.blur(input)
  const active = sheetAt(6)
  view.rerender(active.sheet)
  expect(active.damage / first.damage).toBeCloseTo(1.0125, 6)
  expect(field(damage).getByText('1.25%')).toBeTruthy()
  for (const mindscape of [5, 4, 3, 2, 1, 0]) {
    view.rerender(sheetAt(mindscape).sheet)
    checkDescriptions()
    expect(view.queryByLabelText(label)).toBeNull()
    expect(view.queryByText(buildup)).toBeNull()
    expect(view.queryByText(damage)).toBeNull()
  }
  fireEvent.click(view.getByText('Chief Angel'))
  expect(view.container.textContent).toContain(
    'Each remaining second increases the DMG'
  )
  view.rerender(sheetAt(6).sheet)
  expect(view.getByLabelText(label).getAttribute('value')).toBe('0.5')
  expect(field(damage).getByText('1.25%')).toBeTruthy()
})
