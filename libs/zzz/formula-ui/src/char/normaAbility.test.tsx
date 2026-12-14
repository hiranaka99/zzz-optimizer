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
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Norma_gen.json'
import english from '../../../localization/assets/locales/en/char_Norma.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Norma'
setupVelinaSheet([key, 'Ellen'])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Norma_gen', generated)
  i18n.addResourceBundle('en', 'char_Norma', english)
})

function sheet(mindscape: number, conds: Record<string, number>) {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key, 'Ellen']),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        mindscape,
      })
    ),
    ...withMember(
      'Ellen',
      ...charTagMapNodeEntries({
        ...initialCharacterData('Ellen'),
        level: 60,
        promotion: 5,
      })
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    ...Object.entries(conds).map(([name, value]) =>
      conditionalEntries(key, key, null)(name, value)
    ),
  ])
  return (
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}

// Matches a label whose in-game terms are wrapped in <strong>.
const label = (text: string) => (_: string, el: Element | null) =>
  el?.textContent === text &&
  [...el.children].every((child) => child.textContent !== text)

const fieldRows = (view: ReturnType<typeof render>, title: string) =>
  view.getAllByText(title).map((el) => el.closest('li')!.textContent)

it('labels the Ability settings and shows their fields only when on', () => {
  const view = render(sheet(0, {}))
  expect(
    view.getAllByText(label('Tech Divide stacks on the enemy')).length
  ).toBe(1)
  expect(view.getByText(label('En-Nah Barrage is active'))).toBeTruthy()
  for (const title of [
    'Tech Divide Stun DMG Multiplier',
    'En-Nah Barrage ATK',
    'En-Nah Barrage squad DMG Bonus',
  ])
    expect(view.queryByText(title)).toBeNull()

  view.rerender(sheet(0, { techDivide: 10, enNahBarrage: 1 }))
  expect(fieldRows(view, 'Tech Divide Stun DMG Multiplier')).toEqual([
    expect.stringContaining('30%'),
  ])
  expect(fieldRows(view, 'En-Nah Barrage ATK')).toEqual([
    expect.stringContaining('870'),
  ])
  expect(fieldRows(view, 'En-Nah Barrage squad DMG Bonus')).toEqual([
    expect.stringContaining('20%'),
  ])
})

it('repeats the Tech Divide setting under M2 with the doubled value', () => {
  const view = render(sheet(2, { techDivide: 10 }))
  expect(
    view.getAllByText(label('Tech Divide stacks on the enemy')).length
  ).toBe(2)
  const rows = fieldRows(view, 'Tech Divide Stun DMG Multiplier')
  expect(rows.length).toBe(2)
  for (const row of rows) expect(row).toContain('60%')
})

it('labels the M1 RES reduction after a warhead hit', () => {
  const view = render(sheet(1, { warheadHit: 1 }))
  expect(fieldRows(view, 'Enemy All-Attribute DMG RES reduction')).toEqual([
    expect.stringContaining('15%'),
  ])
})
