import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { nangongYuSheet, setupNangongYuSheet } from './nangongYuTestFixture'

setupNangongYuSheet()

// ZZZ 3.4, HakushinData c89ce79, character/1511.json:1014
it('shows the Delusion Reprise setting, and its squad ATK only while it is on', () => {
  const view = render(nangongYuSheet())
  expect(
    view.getByText(
      'Ether Veil: Delusion Reprise active after Ultimate: Meteor Shower (+50 squad ATK for 30s, shared with Aria and Sunna)'
    )
  ).toBeTruthy()

  const title = 'Squad ATK from Delusion Reprise'
  expect(view.queryByText(title)).toBeNull()
  view.rerender(nangongYuSheet({ conds: { etherVeil: 1 } }))
  expect(view.getByText(title).closest('li')!.textContent).toMatch(/50(\.0)?$/)
})
