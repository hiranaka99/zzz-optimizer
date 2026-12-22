import {
  allDiscSlotKeys,
  type CharacterKey,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import { renderOptimize, setupAnby } from './optimizeTestUtils'

afterEach(() => vi.unstubAllGlobals())

// #404. Every Agent used to list one hit that added up all active Abloom
// sources. Saves from before the split can still name it.
const combined = { sheet: 'Anby', name: 'abloomDmgInst', dim: 'anomalyDmg' }
const source = { sheet: 'Phoenix', name: 'basicAbloomDmg', dim: 'anomalyDmg' }

/** Reopens a save where Anby's Shock is triggered by `owner`'s `settings` */
function reopen(
  target: typeof combined,
  settings: string[],
  owner: CharacterKey = 'Phoenix'
) {
  vi.stubGlobal('Worker', SolverWorker)
  const { database, configId } = setupAnby({ optWengine: true })
  database.chars.getOrCreate(owner)
  // Burnice's and Grace's Abloom need Potential Lv. 1
  database.chars.set(owner, { potential: 1 })
  database.wengines.new(initialWengine('DemaraBatteryMarkII'))
  for (const slotKey of allDiscSlotKeys)
    database.discs.new({
      slotKey,
      setKey:
        slotKey === '5' || slotKey === '6'
          ? 'BloodwingNocturne'
          : 'AstralVoice',
      rarity: 'S',
      mainStatKey: discSlotToMainStatKeys[slotKey][0],
      level: 15,
      substats: [
        { key: 'atk_', upgrades: 2 },
        { key: 'def_', upgrades: 2 },
        { key: 'crit_', upgrades: 2 },
        { key: 'crit_dmg_', upgrades: 2 },
      ],
      location: '',
      lock: false,
      trash: false,
    })
  const { storage } = database
  database.optConfigs.newOrSetGeneratedBuildList(configId, {
    buildDate: 1,
    builds: [{ value: 42, discIds: database.chars.get('Anby')!.equippedDiscs }],
  })
  const [[listId, list]] = database.generatedBuildList.entries
  storage.set(listId, { ...list, target, targetLabel: 'Electric Abloom DMG' })
  storage.set('zzz_team_Anby', {
    ...database.teams.get('Anby'),
    teammates: [
      { characterKey: 'Anby', optConfigId: configId },
      { characterKey: owner },
    ],
    frames: [
      {
        ref: target,
        conditionals: settings.map((condKey) => ({
          sheet: owner,
          src: owner,
          dst: null,
          condKey,
          condValue: 1,
        })),
      },
    ],
  })
  const reopened = new ZzzDatabase(1, storage)
  return {
    database: reopened,
    list: () => reopened.generatedBuildList.get(listId)!,
  }
}

const start = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: /^optimize$/i })

it('searches with the one active Abloom source after loading a combined target', async () => {
  const scores: number[] = []
  for (const target of [combined, source]) {
    const { database, list } = reopen(target, ['basicAbloom'])
    const { unmount } = await renderOptimize(database)
    expect(database.teams.get('Anby')!.frames[0].ref).toEqual(source)
    expect(start().disabled).toBe(false)
    fireEvent.click(start())
    await waitFor(() => expect(list().buildDate).toBeGreaterThan(1), {
      timeout: 20000,
    })
    expect(list().target).toEqual(source)
    scores.push(list().builds[0].value)
    unmount()
  }
  expect(scores[0]).toBeGreaterThan(0)
  expect(scores[0]).toBe(scores[1])
}, 60000)

it.each([
  ['several sources are', ['basicAbloom', 'ultAbloom']],
  ['no source is', []],
])(
  'asks for a new target instead of searching when %s active',
  async (_, settings) => {
    const { database, list } = reopen(combined, settings)
    await renderOptimize(database)
    expect(
      screen.getByRole('button', { name: 'Select an optimization target' })
    ).toBeTruthy()
    expect(
      screen.getByText('Select an optimization target to start a search.')
    ).toBeTruthy()
    expect(start().disabled).toBe(true)

    // The old list keeps its scores, but its target no longer exists
    expect(list().target).toBeUndefined()
    const row = screen.getByRole('group', { name: 'Build 1' })
    expect(row.textContent).toContain('Unknown metric 42')
    expect(screen.getByText(/previous search: Unknown target/)).toBeTruthy()
    expect(row.textContent).not.toContain('Abloom')

    fireEvent.click(
      screen.getByRole('button', { name: 'Select an optimization target' })
    )
    const picker = within(await screen.findByRole('dialog'))
    expect(picker.queryAllByRole('option', { name: /Abloom/ })).toHaveLength(
      settings.length
    )
  },
  60000
)

it.each([
  ['Vivian', 'abloom'],
  ['Phoenix', 'basicAbloom'],
  ['Burnice', 'abloom'],
  ['Grace', 'abloom'],
] as const)(
  'has no active source once %s is deleted from the roster',
  async (owner, setting) => {
    const { database } = reopen(combined, [setting], owner)
    database.chars.remove(owner)
    // Deleting an Agent keeps them in the saved team
    expect(
      database.teams.get('Anby')!.teammates.map((t) => t.characterKey)
    ).toContain(owner)
    await renderOptimize(database)
    expect(start().disabled).toBe(true)
    fireEvent.click(
      screen.getByRole('button', { name: 'Select an optimization target' })
    )
    const picker = within(await screen.findByRole('dialog'))
    expect(picker.getAllByRole('option').length).toBeGreaterThan(0)
    expect(picker.queryAllByRole('option', { name: /Abloom/ })).toEqual([])
  },
  60000
)
