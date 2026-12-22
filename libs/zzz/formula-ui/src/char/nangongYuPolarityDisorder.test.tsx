import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { OptTargetSelectedLabel } from '../optTargetDisplay'
import { nangongYuSheet, setupNangongYuSheet } from './nangongYuTestFixture'

// Burnice's Specialty activates the Additional Ability, Anby's doesn't
setupNangongYuSheet(['Burnice', 'Anby'])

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
