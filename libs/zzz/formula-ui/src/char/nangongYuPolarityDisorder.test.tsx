import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { fireEvent, render, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { OptTargetSelectedLabel } from '../optTargetDisplay'
import { nangongYuSheet, setupNangongYuSheet } from './nangongYuTestFixture'

// Burnice's Specialty activates the Additional Ability, Anby's doesn't
setupNangongYuSheet(['Burnice', 'Anby', 'Aria'])

const setting = 'Anomaly on the enemy: Electric'
const hit = 'Polarity Disorder DMG'

it('shows the Anomaly on the enemy right above the hit, under each trigger', () => {
  const view = render(nangongYuSheet({ teammates: ['Burnice'] }))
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
  view.rerender(nangongYuSheet({ teammates: ['Burnice'], mindscape: 2 }))
  expect(inPageOrder()).toEqual([setting, hit, setting, hit])
  const [ability, m2] = view
    .getAllByText(hit)
    .map((title) => title.closest('li')!.textContent)
  expect(ability).toMatch(/[1-9]/)
  expect(m2).toBe(ability)
})

it('needs the Additional Ability below M2 only', () => {
  const view = render(nangongYuSheet({ teammates: ['Anby'], mindscape: 1 }))
  expect(view.queryByText(hit)).toBeNull()
  view.rerender(nangongYuSheet({ teammates: ['Anby'], mindscape: 2 }))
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
const builtBy = (view: ReturnType<typeof render>) =>
  view.getByText('Built by').closest('li')!

it('names the one squad member who builds the Anomaly, or whose stats stand in', () => {
  const teammates = ['Burnice' as const]
  const view = render(
    nangongYuSheet({ teammates, anomaly: { enemyAnomaly: 1 } })
  )
  expect(builtBy(view).textContent).toBe('Built byBurnice')
  view.rerender(nangongYuSheet({ teammates, anomaly: { enemyAnomaly: ether } }))
  expect(builtBy(view).textContent).toBe('Built byNangong Yu')
  // Electric, when unset
  view.rerender(nangongYuSheet({ teammates }))
  expect(builtBy(view).textContent).toBe(
    'Built byNobody in the squad, so Nangong Yu’s stats are used'
  )
})

it('lets the player choose who built it when several squad members do', () => {
  const update = vi.fn<SetConditionalFunc>()
  const sheet = (anomaly = {}) =>
    nangongYuSheet({
      teammates: ['Aria', 'Burnice'],
      anomaly: { enemyAnomaly: ether, ...anomaly },
      update,
    })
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
  view.rerender(sheet({ enemyAnomalyBuilder: 1511 }))
  expect(select().selectedOptions[0].text).toBe('Nangong Yu')
})
