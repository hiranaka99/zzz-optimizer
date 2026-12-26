import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { conditionalEntries } from '@genshin-optimizer/zzz/formula'
import { fireEvent, render, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { OptTargetSelectedLabel } from '../optTargetDisplay'
import { renderSheet, Sheet, setupSheets } from './sheetTestUtils'

// Burnice's Specialty activates the Additional Ability, Anby's doesn't
setupSheets('NangongYu', 'Burnice', 'Anby', 'Aria')

const setting = 'Anomaly on the enemy: Electric'
const hit = 'Polarity Disorder DMG'

it('shows the Anomaly on the enemy right above the hit, under each trigger', () => {
  const view = renderSheet('NangongYu', { squad: ['Burnice'] })
  const inPageOrder = () =>
    [
      ...view.getAllByRole('button', { name: setting }),
      ...view.queryAllByText(hit),
    ]
      .sort((a, b) =>
        a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
      )
      .map(({ textContent }) => textContent?.trim())
  expect(inPageOrder()).toEqual([setting, hit])

  // M2 is the second trigger of the same hit
  view.rerender(
    <Sheet agent="NangongYu" setup={{ squad: ['Burnice'], mindscape: 2 }} />
  )
  expect(inPageOrder()).toEqual([setting, hit, setting, hit])
  const [ability, m2] = view
    .getAllByText(hit)
    .map((title) => title.closest('li')!.textContent)
  expect(ability).toMatch(/[1-9]/)
  expect(m2).toBe(ability)
})

it('needs the Additional Ability below M2 only', () => {
  const view = renderSheet('NangongYu', { squad: ['Anby'], mindscape: 1 })
  expect(view.queryByText(hit)).toBeNull()
  view.rerender(
    <Sheet agent="NangongYu" setup={{ squad: ['Anby'], mindscape: 2 }} />
  )
  expect(view.getAllByText(hit).length).toBeGreaterThan(0)
})

it('labels the Optimize target without an attribute', () => {
  const { container } = render(
    <OptTargetSelectedLabel
      formulaRef={{
        sheet: 'NangongYu',
        name: 'polarityDisorder_dmg',
        dim: 'anomalyDmg',
      }}
    />
  )
  expect(container.textContent).toBe(hit)
})

const ether = 3
const anomaly = (value: number, builder = 0) => {
  const set = conditionalEntries('anomaly', 'NangongYu', null)
  return [set('enemyAnomaly', value), set('enemyAnomalyBuilder', builder)]
}
const builtBy = (view: ReturnType<typeof render>) =>
  view.getByText('Built by').closest('li')!

it('names the one squad member who builds the Anomaly, or whose stats stand in', () => {
  const squad = ['Burnice' as const]
  const view = renderSheet('NangongYu', { squad, team: anomaly(1) })
  expect(builtBy(view).textContent).toBe('Built byBurnice')
  view.rerender(
    <Sheet agent="NangongYu" setup={{ squad, team: anomaly(ether) }} />
  )
  expect(builtBy(view).textContent).toBe('Built byNangong Yu')
  // Electric, when unset
  view.rerender(<Sheet agent="NangongYu" setup={{ squad }} />)
  expect(builtBy(view).textContent).toBe(
    'Built byNobody in the squad, so Nangong Yu’s stats are used'
  )
})

it('lets the player choose who built it when several squad members do', () => {
  const update = vi.fn<SetConditionalFunc>()
  const sheet = (builder?: number) => (
    <Sheet
      agent="NangongYu"
      setup={{ squad: ['Aria', 'Burnice'], team: anomaly(ether, builder) }}
      update={update}
    />
  )
  const view = render(sheet())
  const select = () =>
    within(builtBy(view)).getByRole<HTMLSelectElement>('combobox', {
      name: 'Built by',
    })
  expect([...select().options].map(({ text }) => text)).toEqual([
    'Aria',
    'Nangong Yu',
  ])
  expect(select().selectedOptions[0].text).toBe('Aria')
  // Their game IDs
  fireEvent.change(select(), { target: { value: '1511' } })
  expect(update).toHaveBeenLastCalledWith(
    'anomaly',
    'enemyAnomalyBuilder',
    'NangongYu',
    null,
    1511
  )
  view.rerender(sheet(1511))
  expect(select().selectedOptions[0].text).toBe('Nangong Yu')
})
