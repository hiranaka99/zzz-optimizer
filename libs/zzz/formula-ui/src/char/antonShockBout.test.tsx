import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { fireEvent, render, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Anton_gen.json'
import english from '../../../localization/assets/locales/en/char_Anton.json'
import { TagTitle } from '../components/TagTitle'
import { hitTag, text } from '../formulaTestUtils'
import {
  condValues,
  renderSheet,
  Sheet,
  section,
  setupSheets,
} from './sheetTestUtils'

const key: CharacterKey = 'Anton'
const bout = 'Burst Mode Extra Shock Bout DMG (45% of the original Shock)'
const source = 'Agent who inflicted the Shock'
const id = (agent: CharacterKey) => Number(getCharacterMeta(agent).id)

setupSheets(key, 'Grace', 'Koleda')

/** Anton's sheet at level 60 and Core F, with his saved settings */
const antonSheet = (
  conds: Record<string, number>,
  squad: CharacterKey[] = ['Grace'],
  update?: SetConditionalFunc
) => renderSheet(key, { squad, conds }, update)

const row = (view: ReturnType<typeof render>, title: string) =>
  view.getByText(title).closest('li')!

// ZZZ 3.4 text, HakushinData c89ce79, character/1111.json:1727
it('shows the extra bout under Burst Mode, from the chosen Shock', () => {
  const own = antonSheet({ burst_mode: 1 })
  expect(own.getByRole('button', { name: english.abilityCond })).toBeTruthy()
  expect(section(own, row(own, bout))).toBe(generated.ability.name)
  // 45% of the 809.55 and 1088.65 pinned in Anton.shockBout.test.ts
  expect(row(own, bout).textContent).toContain('364.3')
  own.unmount()
  const graces = antonSheet({ burst_mode: 1, shockSource: id('Grace') })
  expect(row(graces, bout).textContent).toContain('489.89')
})

it.each<[string, Record<string, number>, CharacterKey[]]>([
  ['Burst Mode is off', {}, ['Grace']],
  ['his Additional Ability is inactive', { burst_mode: 1 }, []],
])('hides the bout while %s', (_, conds, squad) => {
  const view = antonSheet(conds, squad)
  expect(view.getByRole('button', { name: english.abilityCond })).toBeTruthy()
  expect(view.queryByText(bout)).toBeNull()
})

it('lets the player choose between the squad’s Electric Agents', () => {
  const update = vi.fn()
  const view = antonSheet({ burst_mode: 1 }, ['Koleda', 'Grace'], update)
  const select = view.getByLabelText(source) as HTMLSelectElement
  expect(
    within(select)
      .getAllByRole('option')
      .map((option) => option.textContent)
  ).toEqual(['Anton', 'Grace'])
  expect(select.selectedOptions[0].textContent).toBe('Anton')
  fireEvent.change(select, { target: { value: id('Grace') } })
  expect(update).toHaveBeenCalledWith(
    key,
    'shockSource',
    key,
    null,
    id('Grace')
  )
})

it('names Anton without a choice when no one else is Electric', () => {
  const view = antonSheet({ burst_mode: 1 }, ['Koleda'])
  expect(view.queryByLabelText(source)).toBeNull()
  expect(row(view, source).textContent).toContain('Anton')
})

it('keeps a removed source selected but disabled until replaced', () => {
  const update = vi.fn()
  const conds = { burst_mode: 1, shockSource: id('Grace') }
  const view = antonSheet(conds, ['Koleda'], update)
  expect(row(view, source).textContent).toContain(
    'Grace is not an Electric Agent in the squad. Choose another Agent.'
  )
  const select = view.getByLabelText(source)
  const removed = within(select).getByRole('option', {
    name: 'Grace',
    selected: true,
  })
  expect(removed.hasAttribute('disabled')).toBe(true)
  fireEvent.change(select, {
    target: { value: id(key) },
  })
  expect(update).toHaveBeenCalledWith(key, 'shockSource', key, null, id(key))
})

it('shows an unknown saved source by ID even on an older targeted setting', () => {
  const unknown = 999999
  const [saved] = condValues(key, { shockSource: unknown })
  const view = render(
    <Sheet
      agent={key}
      setup={{ squad: ['Grace'] }}
      values={[{ ...saved, dst: key }]}
    />
  )
  const select = view.getByLabelText(source)
  const removed = within(select).getByRole('option', {
    name: String(unknown),
    selected: true,
  })
  expect(removed.hasAttribute('disabled')).toBe(true)
})

it('names the bout in target lists', () => {
  expect(text(<TagTitle tag={hitTag(key, 'ability_shock_dmg')} />)).toBe(bout)
})
