import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { conditionalEntries } from '@genshin-optimizer/zzz/formula'
import { fireEvent, render, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import english from '../../../localization/assets/locales/en/char_Kafka.json'
import { OptTargetSelectedLabel } from '../optTargetDisplay'
import { condValues, Sheet, setupSheets } from './sheetTestUtils'

setupSheets('Kafka')

const sheet = (enemyAnomaly: number, update?: SetConditionalFunc) => (
  <Sheet
    agent="Kafka"
    setup={{
      mindscape: 4,
      team: [
        conditionalEntries(
          'anomaly',
          'Kafka',
          null
        )('enemyAnomaly', enemyAnomaly),
      ],
    }}
    values={condValues('Kafka', { enemyAnomaly }, 'anomaly')}
    update={update}
  />
)

const label = 'Anomaly on the enemy: '
const hitTitles = Object.entries(english)
  .filter(([name]) => /(lightningSurge|polarityDisorder)_dmg$/.test(name))
  .map(([, title]) => title)

it('shows the Anomaly on the enemy right above each hit it changes, Electric when unset', () => {
  const view = render(sheet(0))
  const settings = view.getAllByRole('button', { name: `${label}Electric` })
  expect(hitTitles).toHaveLength(6)
  expect(settings).toHaveLength(6)
  const hits = hitTitles.map((title) => view.getByText(title))
  const inPageOrder = [...settings, ...hits].sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
  )
  expect(inPageOrder.map((element) => hits.includes(element))).toEqual(
    hits.flatMap(() => [false, true])
  )
  expect(view.queryByText(/None/)).toBeNull()
})

it.each([
  ['unset', 0],
  ['Electric', 2],
])('offers each Anomaly once and marks Electric when %s', (_, value) => {
  const update = vi.fn<SetConditionalFunc>()
  const view = render(sheet(value, update))
  fireEvent.click(view.getAllByRole('button', { name: `${label}Electric` })[0])
  const menu = within(view.getByRole('menu'))
  expect(menu.getAllByRole('menuitem').map((i) => i.textContent)).toEqual(
    [
      'Fire',
      'Electric',
      'Ether',
      'Physical',
      'Ice',
      'Frost',
      'Wind',
      'Genesis Flare',
    ].map((anomaly) => label + anomaly)
  )
  expect(
    menu
      .getAllByRole('menuitem')
      .filter((item) => item.classList.contains('Mui-selected'))
      .map((item) => item.textContent)
  ).toEqual([`${label}Electric`])
  fireEvent.click(menu.getByRole('menuitem', { name: `${label}Genesis Flare` }))
  expect(update).toHaveBeenLastCalledWith(
    'anomaly',
    'enemyAnomaly',
    'Kafka',
    null,
    8
  )
})

it('returns to the default by choosing Electric', () => {
  const update = vi.fn<SetConditionalFunc>()
  const view = render(sheet(7, update))
  expect(view.getAllByRole('button', { name: `${label}Wind` })).toHaveLength(6)
  fireEvent.click(view.getAllByRole('button', { name: `${label}Wind` })[0])
  fireEvent.click(view.getByRole('menuitem', { name: `${label}Electric` }))
  expect(update).toHaveBeenLastCalledWith(
    'anomaly',
    'enemyAnomaly',
    'Kafka',
    null,
    0
  )
})

it('labels the six Optimize targets without an attribute', () => {
  for (const name of [
    'core_lightningSurge_dmg',
    'basic_lightningSurge_dmg',
    'exSpecial_lightningSurge_dmg',
    'm4_lightningSurge_dmg',
    'basic_polarityDisorder_dmg',
    'ult_polarityDisorder_dmg',
  ] as const) {
    const { container } = render(
      <OptTargetSelectedLabel
        formulaRef={{ sheet: 'Kafka', name, dim: 'anomalyDmg' }}
      />
    )
    expect(container.textContent).toBe(english[name])
  }
})
