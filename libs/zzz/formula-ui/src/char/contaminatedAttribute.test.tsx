import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { DocumentDisplay } from '@genshin-optimizer/game-opt/sheet-ui'
import { conditionalEntries, own } from '@genshin-optimizer/zzz/formula'
import * as anomalyMeta from '@genshin-optimizer/zzz/formula/meta/common/anomaly'
import { fireEvent, render, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { TagDisplay } from '../components'
import { calc, type Setup } from '../formulaTestUtils'
import { anomalyDocuments } from './anomalyDocuments'
import { condValues, Sheet, setupSheets } from './sheetTestUtils'

const members = ['Velina', 'Roxy'] as const
setupSheets(...members)

const windswept: Setup = {
  squad: ['Roxy'],
  team: [conditionalEntries('anomaly', 'Velina', null)('windswept', 1)],
}

// The Optimize page's Anomaly section renders these documents.
const optimizeAnomaly = anomalyDocuments.map((doc, index) => (
  <DocumentDisplay key={index} document={doc} />
))

it('offers the Contaminated attribute next to Windswept in Optimize, None by default', () => {
  const setConditional = vi.fn<SetConditionalFunc>()
  const view = render(
    <Sheet agent="Velina" setup={windswept} update={setConditional}>
      {optimizeAnomaly}
    </Sheet>
  )
  const text = view.container.textContent!
  expect(text.indexOf('Windswept')).toBeLessThan(
    text.indexOf('Contaminated attribute: None')
  )
  const bonus = view
    .getByText('Direct Wind and Contaminated attribute DMG Bonus')
    .closest('li')!
  expect(within(bonus).queryByText('10%')).toBeTruthy()

  fireEvent.click(
    view.getByRole('button', { name: 'Contaminated attribute: None' })
  )
  const options = view.getAllByRole('menuitem').map((item) => item.textContent)
  expect(options).toEqual([
    'Contaminated attribute: None',
    'Contaminated attribute: Fire',
    'Contaminated attribute: Ice',
    'Contaminated attribute: Electric',
    'Contaminated attribute: Physical',
    'Contaminated attribute: Ether',
  ])
  fireEvent.click(
    view.getByRole('menuitem', { name: 'Contaminated attribute: Physical' })
  )
  expect(setConditional).toHaveBeenLastCalledWith(
    'anomaly',
    'contaminatedAttribute',
    'Velina',
    null,
    4
  )
})

it('shows a saved Contaminated attribute', () => {
  const view = render(
    <Sheet
      agent="Velina"
      setup={windswept}
      values={condValues('Velina', { contaminatedAttribute: 4 }, 'anomaly')}
    >
      {optimizeAnomaly}
    </Sheet>
  )
  expect(
    view.getByRole('button', { name: 'Contaminated attribute: Physical' })
  ).toBeTruthy()
})

// Roxy's labels load lazily, so wait for the sheet.
it.each(members)(
  'shows the Contaminated attribute on %s’s sheet',
  async (key) => {
    const view = render(
      <Sheet
        agent={key}
        setup={{ squad: members.filter((member) => member !== key) }}
      />
    )
    expect(
      await view.findByRole('button', { name: 'Contaminated attribute: None' })
    ).toBeTruthy()
  }
)

// Buff listings, the Anomaly section and the Optimize target picker title each
// bonus by its tag.
it('labels Windswept’s and Roxy’s bonuses as direct Wind and Contaminated DMG', () => {
  const roxy = calc('Velina', windswept)
    .listFormulas(own.listing.buffs)
    .find(({ tag }) => tag.name === 'ability_direct_dmg_')
  expect(roxy).toBeDefined()
  for (const tag of [anomalyMeta.buffs.windswept_direct_dmg_.tag, roxy!.tag]) {
    const view = render(
      <Sheet agent="Velina" setup={windswept}>
        <TagDisplay tag={tag} />
      </Sheet>
    )
    expect(view.container.textContent, String(tag.name)).toBe(
      'Direct Wind and Contaminated attribute DMG Bonus'
    )
    view.unmount()
  }
})
