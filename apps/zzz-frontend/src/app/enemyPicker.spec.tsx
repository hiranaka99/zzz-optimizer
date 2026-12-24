import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import {
  getTeamEnemy,
  type TeamEnemyStat,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { openBuildsTab, renderOptimize, setupAnby } from './optimizeTestUtils'

const tableLoaded = vi.hoisted(() => vi.fn())
vi.mock('@genshin-optimizer/zzz/stats/enemies', async (original) => {
  tableLoaded()
  return original()
})

// The recent picks stay on the device.
beforeEach(() => localStorage.clear())

const editor = () =>
  within(screen.getByRole('region', { name: 'Enemy Editor' }))
const field = (label: string) =>
  editor().getByLabelText<HTMLInputElement>(label)
const saved = (database: ZzzDatabase, key: 'Anby' | 'Billy' = 'Anby') =>
  getTeamEnemy(database.teams.get(key)!)

async function openPicker(name: RegExp | string = 'Choose enemy') {
  const button = editor().getByRole('button', { name })
  act(() => button.focus())
  fireEvent.click(button)
  // The first picker imports the table.
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  return screen.findByRole('combobox', { name: 'Search enemies' })
}
const options = () =>
  within(screen.getByRole('listbox', { name: 'Enemies' })).queryAllByRole(
    'option'
  )
async function search(query: string) {
  const input = await openPicker(/^(Choose|Change) enemy$/)
  fireEvent.change(input, { target: { value: query } })
  await waitFor(() =>
    expect(
      options().every((option) =>
        option.textContent!.toLowerCase().includes(query.toLowerCase())
      )
    ).toBe(true)
  )
  return options()
}
async function pick(name: string) {
  const [option] = await search(name)
  fireEvent.click(option)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}
const row = (
  q: TeamEnemyStat['tag']['q'],
  attribute: TeamEnemyStat['tag']['attribute'],
  value: number
): TeamEnemyStat => ({ tag: attribute ? { q, attribute } : { q }, value })
const byTag = (rows: readonly TeamEnemyStat[]) =>
  rows.map(({ tag, value }) => `${tag.q} ${tag.attribute} ${value}`).sort()

// "Ye Shiyuan the Thrall", ZZZ 3.4, HakushinData c89ce79 monster/30042.json,
// variant 31353. The variant 31351 has the same values.
const boss = 'Ye Shiyuan the Thrall'
const bossRows = byTag([
  row('res_', 'electric', 40),
  ...(['res_', 'dazeRes_', 'anomBuildupRes_'] as const).flatMap((q) =>
    (['physical', 'ice', 'wind'] as const).map((attr) => row(q, attr, -20))
  ),
  row('dazeRes_', 'electric', 20),
  row('anomBuildupRes_', 'electric', 20),
])

// First, while nothing has loaded the table yet.
it('keeps today’s enemy, and loads no table, for a player who picks nothing', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  expect(field('Enemy DEF').value).toBe('953')
  expect(field('Enemy Stun Multiplier').value).toBe('150')
  expect(saved(database)).toEqual({
    enemyDef: 953,
    enemyStunMultiplier: 150,
    enemyStats: [],
  })
  expect(tableLoaded).not.toHaveBeenCalled()

  fireEvent.click(editor().getByRole('button', { name: 'Choose enemy' }))
  await screen.findByRole('option', { name: new RegExp(boss) })
  expect(tableLoaded).toHaveBeenCalledTimes(1)
}, 20000)

it.each([
  // 1 - 40% RES. The DEF is the same as before.
  ['is not Stunned', 0, /DMG-40(\.0)?% since the last change$/],
  // The same, at a Stun DMG Multiplier of 200% instead of 150%.
  ['is Stunned', 1, /DMG-20(\.0)?% since the last change$/],
])(
  'fills in the example boss for an Electric Agent while it %s',
  async (_, stunned, change) => {
    const { database } = setupAnby({})
    // Electric, unlike the Basic Attacks before it.
    database.teams.setFrame0('Anby', {
      ref: {
        sheet: 'Anby',
        name: 'EXSpecialAttackLightningBolt_0',
        dim: 'standardDmg',
      },
    })
    database.teams.setFrameConditional(
      'Anby',
      0,
      'enemy',
      'isStunned',
      'Anby',
      null,
      stunned
    )
    await renderOptimize(database, false)
    const changes = vi.fn()
    database.teams.follow('Anby', changes)
    await pick(boss)
    expect(changes).toHaveBeenCalledTimes(1)
    const { enemyStats, ...enemy } = saved(database)
    expect(enemy).toEqual({
      enemyPreset: { monsterId: 30042, variantId: 31351 },
      enemyDef: 953,
      enemyStunMultiplier: 200,
    })
    expect(byTag(enemyStats)).toEqual(bossRows)
    expect(field('Enemy Stun Multiplier').value).toBe('200')
    expect(
      screen.getByRole('group', { name: 'Target with equipped gear' })
        .textContent
    ).toMatch(change)
  },
  20000
)

it('finds an older boss by part of its name and shows the values of each variant', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  await openPicker()
  const bosses = screen.getByRole('group', { name: 'Bosses' })
  expect(options()[0]).toBe(within(bosses).getAllByRole('option')[0])
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Search enemies' }), {
    key: 'Escape',
  })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

  // Also an enemy that the game doesn't tag as a boss.
  await search('dead end butcher')
  expect(
    within(screen.getByRole('group', { name: 'Other enemies' })).getByRole(
      'option',
      { name: /^Dead End Butcher/ }
    )
  ).toBeTruthy()
  fireEvent.change(screen.getByRole('combobox', { name: 'Search enemies' }), {
    target: { value: 'covenant GUARD' },
  })
  // HakushinData c89ce79 monster/30044.json
  await waitFor(() => expect(options()).toHaveLength(1))
  fireEvent.change(screen.getByRole('combobox', { name: 'Search enemies' }), {
    target: { value: 'the thrall' },
  })
  await waitFor(() => expect(options()[0].textContent).toContain(boss))
  const [thrall] = options()
  for (const text of [
    'DEF 953',
    'Stun DMG Multiplier 200%',
    'RES Electric 40% · Ice, Physical, Wind -20%',
    'Daze RES, Anomaly Buildup RES Electric 20% · Ice, Physical, Wind -20%',
  ])
    expect(thrall.textContent).toContain(text)
  fireEvent.change(screen.getByRole('combobox', { name: 'Search enemies' }), {
    target: { value: 'xyz' },
  })
  await screen.findByText('No enemy has this name.')
  expect(options()).toHaveLength(0)
}, 20000)

it('picks one of several variants with the keyboard', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  const variants = await search('Drowned Ideal')
  // HakushinData c89ce79 has two variants of it with different values.
  expect(variants).toHaveLength(2)
  expect(variants[0].textContent).not.toBe(variants[1].textContent)
  const input = screen.getByRole('combobox', { name: 'Search enemies' })
  expect(document.activeElement).toBe(input)
  expect(input.getAttribute('aria-activedescendant')).toBe(variants[0].id)
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  expect(input.getAttribute('aria-activedescendant')).toBe(variants[1].id)
  fireEvent.keyDown(input, { key: 'Enter' })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  const { variantId } = saved(database).enemyPreset!
  expect(document.activeElement).toBe(
    editor().getByRole('button', { name: 'Change enemy' })
  )

  await search('Drowned Ideal')
  const [first, second] = options()
  expect(first.getAttribute('aria-selected')).toBe('false')
  expect(second.getAttribute('aria-selected')).toBe('true')
  fireEvent.click(first)
  expect(saved(database).enemyPreset!.variantId).not.toBe(variantId)
}, 20000)

it('keeps the player’s debuffs, and Undo restores the earlier enemy in one write', async () => {
  const { database } = setupAnby({})
  const debuffs = [
    row('resRed_', 'electric', 15),
    row('stun_', undefined, 35),
    row('defRed_', undefined, 25),
  ]
  const earlier = {
    enemyPreset: { monsterId: 20007, variantId: 11454, level: 50 },
    enemyDef: 700,
    enemyStunMultiplier: 125,
    enemyStats: [
      debuffs[0],
      row('res_', undefined, 10),
      debuffs[1],
      row('dazeRes_', 'electric', 0),
      row('anomBuildupRes_', 'lumiflux', 5),
      debuffs[2],
    ],
  }
  database.teams.setEnemy('Anby', earlier)
  await renderOptimize(database, false)
  await pick(boss)
  expect(byTag(saved(database).enemyStats)).toEqual(
    [...bossRows, ...byTag(debuffs)].sort()
  )
  const notice = within(await screen.findByRole('alert'))
  expect(notice.getByText(/previous enemy values were replaced/)).toBeTruthy()

  // It also stays available next to the results.
  await openBuildsTab(screen.getByRole('tab', { name: 'Optimize & Builds' }))
  const changes = vi.fn()
  database.teams.follow('Anby', changes)
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(changes).toHaveBeenCalledTimes(1)
  expect(saved(database)).toEqual(earlier)
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
  expect(screen.getByText(/enemy values are back/)).toBeTruthy()
}, 30000)

it('withdraws Undo once the enemy was edited or another Agent is shown', async () => {
  const { database } = setupAnby({})
  database.chars.getOrCreate('Billy')
  database.teams.getOrCreate('Billy')
  database.teams.set('Billy', { enemyDef: 1 })
  await renderOptimize(database, false)
  const undo = () => screen.queryByRole('button', { name: 'Undo' })
  await pick(boss)
  expect(undo()).toBeTruthy()
  // Not a value of the enemy, so Undo wouldn't lose it.
  fireEvent.click(editor().getByRole('button', { name: /Enemy is Stunned/ }))
  expect(undo()).toBeTruthy()
  fireEvent.change(field('Enemy DEF'), { target: { value: '800' } })
  fireEvent.blur(field('Enemy DEF'))
  expect(undo()).toBeNull()
  expect(saved(database).enemyDef).toBe(800)

  await pick('Dead End Butcher')
  expect(undo()).toBeTruthy()
  await act(async () => {
    database.dbMeta.set({ optCharKey: 'Billy' })
  })
  await waitFor(() => expect(field('Enemy DEF').value).toBe('1'), {
    timeout: 10000,
  })
  expect(undo()).toBeNull()
  await act(async () => {
    database.dbMeta.set({ optCharKey: 'Anby' })
  })
  await waitFor(() => expect(field('Enemy DEF').value).not.toBe('1'))
  expect(undo()).toBeNull()
  expect(saved(database, 'Billy').enemyDef).toBe(1)
}, 30000)

it('names the enemy after a reload and an upload, and says when it was changed', async () => {
  const { database } = setupAnby({})
  const view = await renderOptimize(database, false)
  await pick(boss)
  const changed = () => editor().queryByText(/changed since you picked it/)
  expect(editor().getByText(boss)).toBeTruthy()
  expect(changed()).toBeNull()
  view.unmount()

  const uploaded = new ZzzDatabase(1, createTestSandboxStorage())
  uploaded.importZOOD(
    JSON.parse(
      JSON.stringify(new ZzzDatabase(1, database.storage).exportZOOD())
    ),
    true,
    true
  )
  uploaded.dbMeta.set({ optCharKey: 'Anby' })
  await renderOptimize(uploaded, false)
  expect(await editor().findByText(boss)).toBeTruthy()
  expect(changed()).toBeNull()

  const { enemyStats, ...enemy } = saved(uploaded)
  const edit = (update: object) =>
    act(() => {
      uploaded.teams.setEnemy('Anby', { ...enemy, enemyStats, ...update })
    })
  // The player's debuffs, the order of the rows and rows of 0% don't count.
  // Neither does how rows add up: these two make Electric RES 40%.
  edit({
    enemyStats: [
      row('resRed_', undefined, 15),
      row('stun_', undefined, 35),
      row('res_', 'fire', 0),
      row('dazeRes_', undefined, 0),
      row('res_', 'electric', 0.1),
      row('res_', 'electric', 39.9),
      ...enemyStats
        .filter(({ tag }) => tag.q !== 'res_' || tag.attribute !== 'electric')
        .reverse(),
    ],
  })
  expect(changed()).toBeNull()
  for (const update of [
    { enemyDef: 952 },
    { enemyStunMultiplier: 150 },
    ...(['res_', 'dazeRes_', 'anomBuildupRes_'] as const).flatMap((q) => [
      { enemyStats: [...enemyStats, row(q, 'fire', 5)] },
      { enemyStats: [...enemyStats, row(q, undefined, 5)] },
    ]),
  ]) {
    edit(update)
    expect(changed(), JSON.stringify(update)).toBeTruthy()
    edit({})
    expect(changed()).toBeNull()
  }
}, 30000)

it('compares the DEF with that of the level of the picked fight', async () => {
  // HakushinData c89ce79 monster/20007.json: "Heavy Striker" has 639 DEF at
  // level 50 and 858 from level 60.
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  await pick('Heavy Striker')
  const { enemyPreset } = saved(database)
  expect(enemyPreset).toEqual({ monsterId: 20007, variantId: 11454 })
  const changed = () => editor().queryByText(/changed since you picked it/)
  expect(changed()).toBeNull()
  act(() => {
    database.teams.set('Anby', { enemyPreset: { ...enemyPreset!, level: 50 } })
  })
  expect(changed()).toBeTruthy()
  act(() => {
    database.teams.set('Anby', { enemyDef: 639 })
  })
  expect(changed()).toBeNull()
}, 20000)

it('shows nothing for a preset that it does not know, and keeps the values', async () => {
  const { database } = setupAnby({})
  const enemy = {
    enemyPreset: { monsterId: 99999999, variantId: 1 },
    enemyDef: 777,
    enemyStunMultiplier: 180,
    enemyStats: [row('res_', 'electric', 30)],
  }
  database.teams.setEnemy('Anby', enemy)
  const reopened = new ZzzDatabase(1, database.storage)
  await renderOptimize(reopened, false)
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  expect(editor().getByRole('button', { name: 'Choose enemy' })).toBeTruthy()
  expect(editor().queryByText(/changed/)).toBeNull()
  expect(field('Enemy DEF').value).toBe('777')
  expect(saved(reopened)).toEqual(enemy)
}, 20000)
