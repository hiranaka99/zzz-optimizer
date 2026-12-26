import { conditionalEntries } from '@genshin-optimizer/zzz/formula'
import { expect, it } from 'vitest'
import { label, renderSheet, Sheet, setupSheets } from './sheetTestUtils'

// Another Faction, but an Anomaly Agent, so the Additional Ability is active
const teammates = ['Burnice' as const]
setupSheets('NangongYu', ...teammates)

const stunned = [conditionalEntries('enemy', 'NangongYu', null)('isStunned', 1)]

const settingLabel =
  'Enemy has Misstep from the third hit of Basic Attack: Adorable Explosive Impact or from Ultimate: Meteor Shower (counts while Stunned)'

const buildup = 'Squad Anomaly Buildup increase on a Stunned enemy'
const chainBuildup =
  'Additional squad Chain Attack Anomaly Buildup increase on a Stunned enemy'
const stunMultiplier = 'Stun DMG Multiplier increase'

// ZZZ 3.4 text, HakushinData c89ce79, character/1511.json
it('shows the squad buildup while the enemy is Stunned, and Misstep while its setting is on', () => {
  const view = renderSheet('NangongYu', { squad: teammates })
  const rows = (title: string) =>
    view.queryAllByText(title).map((el) => el.closest('li')!.textContent)
  expect(view.getAllByText(label(settingLabel)).length).toBe(1)
  for (const title of [buildup, chainBuildup, stunMultiplier])
    expect(rows(title)).toEqual([])

  view.rerender(
    <Sheet agent="NangongYu" setup={{ squad: teammates, team: stunned }} />
  )
  for (const title of [buildup, chainBuildup])
    expect(rows(title)).toEqual([expect.stringMatching(/30(\.0)?%/)])
  expect(rows(stunMultiplier)).toEqual([])

  view.rerender(
    <Sheet
      agent="NangongYu"
      setup={{ squad: teammates, team: stunned, conds: { misstep: 1 } }}
    />
  )
  expect(rows(stunMultiplier)).toEqual([expect.stringMatching(/30(\.0)?%/)])
})

it('repeats the Misstep setting under M2 with the doubled value', () => {
  const view = renderSheet('NangongYu', {
    squad: teammates,
    mindscape: 2,
    team: stunned,
    conds: { misstep: 1 },
  })
  expect(view.getAllByText(label(settingLabel)).length).toBe(2)
  const values = view
    .getAllByText(stunMultiplier)
    .map((el) => el.closest('li')!.textContent)
  expect(values.length).toBe(2)
  for (const value of values) expect(value).toMatch(/60(\.0)?%/)
})
