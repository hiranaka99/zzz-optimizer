import type { AttributeKey } from '@genshin-optimizer/zzz/consts'
import {
  getTeamEnemy,
  type TeamEnemyStat,
  type ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect, vi } from 'vitest'

// ZZZ 3.4, HakushinData c89ce79 monster/30042.json. The picker lists its variant
// 31351, and 31353 has the same values.
export const thrall = 'Ye Shiyuan the Thrall'
/** 639 DEF at level 50 and 858 from level 60, see monster/20007.json there. */
export const heavyStriker = { monsterId: 20007, variantId: 11454 }

export const enemyRow = (
  q: TeamEnemyStat['tag']['q'],
  attribute: AttributeKey | undefined,
  value: number
): TeamEnemyStat => ({ tag: attribute ? { q, attribute } : { q }, value })

export const savedEnemy = (
  database: ZzzDatabase,
  key: 'Anby' | 'Billy' = 'Anby'
) => getTeamEnemy(database.teams.get(key)!)

export const enemyEditor = () =>
  within(screen.getByRole('region', { name: 'Enemy Editor' }))
export const searchField = () =>
  screen.getByRole<HTMLInputElement>('combobox', { name: 'Search enemies' })
export const enemyOptions = () =>
  within(screen.getByRole('listbox', { name: 'Enemies' })).queryAllByRole(
    'option'
  )

/** Opens the picker, and waits for the table and the current enemies. */
export async function openPicker() {
  const button = enemyEditor().getByRole('button', {
    name: /^(Choose|Change) enemy$/,
  })
  act(() => button.focus())
  fireEvent.click(button)
  // The first picker imports the table.
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  await screen.findByRole('group', { name: 'Bosses' })
  await waitFor(() =>
    expect(screen.queryByText('Loading the current enemies…')).toBeNull()
  )
  return searchField()
}

export const pickerClosed = () =>
  waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

export async function closePicker() {
  fireEvent.keyDown(searchField(), { key: 'Escape' })
  await pickerClosed()
}

/** Opens the picker and searches for a name. */
export async function searchEnemies(query: string) {
  fireEvent.change(await openPicker(), { target: { value: query } })
  await waitFor(() =>
    expect(
      enemyOptions().every((option) =>
        option.textContent!.toLowerCase().includes(query.toLowerCase())
      )
    ).toBe(true)
  )
  return enemyOptions()
}

export async function pickEnemy(name: string) {
  const [option] = await searchEnemies(name)
  fireEvent.click(option)
  await pickerClosed()
}
