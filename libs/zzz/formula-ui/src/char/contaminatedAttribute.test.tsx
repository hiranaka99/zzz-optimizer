import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { DocumentDisplay } from '@genshin-optimizer/game-opt/sheet-ui'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import * as anomalyMeta from '@genshin-optimizer/zzz/formula/meta/common/anomaly'
import { fireEvent, render, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { TagDisplay } from '../components'
import { anomalyDocuments } from './anomalyDocuments'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

setupVelinaSheet(['Velina', 'Roxy'])

const members = ['Velina', 'Roxy'] as const
function calc(windswept: boolean) {
  return zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((member) =>
      withMember(
        member,
        ...charTagMapNodeEntries({
          ...initialCharacterData(member),
          promotion: 5,
        })
      )
    ),
    ...(windswept
      ? [conditionalEntries('anomaly', 'Velina', null)('windswept', 1)]
      : []),
    own.common.critMode.add('avg'),
    enemy.common.def.add(953),
    enemy.common.unstun_.add(1),
  ])
}

const physical = {
  sheet: 'anomaly',
  condKey: 'contaminatedAttribute',
  src: 'Velina',
  dst: null,
  condValue: 4,
}

// The Optimize page's Anomaly section renders these documents.
const optimizeAnomaly = anomalyDocuments.map((doc, index) => (
  <DocumentDisplay key={index} document={doc} />
))

it('offers the Contaminated attribute next to Windswept in Optimize, None by default', () => {
  const setConditional = vi.fn<SetConditionalFunc>()
  const view = render(
    <VelinaSheet calc={calc(true)} update={setConditional}>
      {optimizeAnomaly}
    </VelinaSheet>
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
    <VelinaSheet calc={calc(true)} values={[physical]}>
      {optimizeAnomaly}
    </VelinaSheet>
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
      <VelinaSheet calc={calc(false)} main={key}>
        <CharMechanicsGroupedDisplay charKey={key} />
      </VelinaSheet>
    )
    expect(
      await view.findByRole('button', { name: 'Contaminated attribute: None' })
    ).toBeTruthy()
  }
)

// Buff listings, the Anomaly section and the Optimize target picker title each
// bonus by its tag.
it('labels Windswept’s and Roxy’s bonuses as direct Wind and Contaminated DMG', () => {
  const roxy = calc(true)
    .withTag({ src: 'Velina', dst: 'Velina' })
    .listFormulas(own.listing.buffs)
    .find(({ tag }) => tag.name === 'ability_direct_dmg_')
  expect(roxy).toBeDefined()
  for (const tag of [anomalyMeta.buffs.windswept_direct_dmg_.tag, roxy!.tag]) {
    const view = render(
      <VelinaSheet calc={calc(true)}>
        <TagDisplay tag={tag} />
      </VelinaSheet>
    )
    expect(view.container.textContent, String(tag.name)).toBe(
      'Direct Wind and Contaminated attribute DMG Bonus'
    )
    view.unmount()
  }
})
