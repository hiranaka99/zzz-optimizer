import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import {
  type TeamEnemyStat,
  ZzzDatabase,
  importZOOD,
} from '@genshin-optimizer/zzz/db'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import {
  closePicker,
  enemyEditor,
  enemyOptions,
  enemyRow,
  heavyStriker,
  openPicker,
  pickEnemy,
  pickerClosed,
  savedEnemy,
  searchEnemies,
  searchField,
  thrall,
} from './enemyPickerTestUtils'
import {
  openBuildsTab,
  renderOptimize,
  setupAnby,
  switchAgent,
} from './optimizeTestUtils'

const tableLoaded = vi.hoisted(() => vi.fn())
vi.mock('@genshin-optimizer/zzz/stats/enemies', async (original) => {
  tableLoaded()
  return original()
})

// The recent picks stay on the device.
beforeEach(() => localStorage.clear())

const field = (label: string) =>
  enemyEditor().getByLabelText<HTMLInputElement>(label)
const byTag = (rows: readonly TeamEnemyStat[]) =>
  rows.map(({ tag, value }) => `${tag.q} ${tag.attribute} ${value}`).sort()

// The values of the example boss in #735
const bossRows = byTag([
  enemyRow('res_', 'electric', 40),
  ...(['res_', 'dazeRes_', 'anomBuildupRes_'] as const).flatMap((q) =>
    (['physical', 'ice', 'wind'] as const).map((attr) => enemyRow(q, attr, -20))
  ),
  enemyRow('dazeRes_', 'electric', 20),
  enemyRow('anomBuildupRes_', 'electric', 20),
])

// First, while nothing has loaded the table yet.
it('keeps today’s enemy, and loads no table, for a player who picks nothing', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  expect(field('Enemy DEF').value).toBe('953')
  expect(field('Enemy Stun DMG Multiplier').value).toBe('150')
  expect(savedEnemy(database)).toEqual({
    enemyDef: 953,
    enemyStunMultiplier: 150,
    enemyStats: [],
  })
  expect(tableLoaded).not.toHaveBeenCalled()

  fireEvent.click(enemyEditor().getByRole('button', { name: 'Choose enemy' }))
  await screen.findByRole('option', { name: new RegExp(thrall) })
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
    database.teams.setTargetHit('Anby', {
      sheet: 'Anby',
      name: 'EXSpecialAttackLightningBolt_0',
      dim: 'standardDmg',
    })
    database.teams.setConditional(
      'Anby',
      'enemy',
      'isStunned',
      'Anby',
      null,
      stunned
    )
    await renderOptimize(database, false)
    const changes = vi.fn()
    database.teams.follow('Anby', changes)
    await pickEnemy(thrall)
    expect(changes).toHaveBeenCalledTimes(1)
    const { enemyStats, ...enemy } = savedEnemy(database)
    expect(enemy).toEqual({
      enemyPreset: { monsterId: 30042, variantId: 31351 },
      enemyDef: 953,
      enemyStunMultiplier: 200,
    })
    expect(byTag(enemyStats)).toEqual(bossRows)
    expect(field('Enemy Stun DMG Multiplier').value).toBe('200')
    const resTable = enemyEditor().getByRole('table', {
      name: 'Enemy RES by Attribute',
    })
    expect(within(resTable).getAllByRole('row')).toHaveLength(5)
    expect(enemyEditor().queryAllByPlaceholderText('Stat Value')).toHaveLength(
      0
    )
    expect(
      within(resTable).getByLabelText<HTMLInputElement>('Electric RES%').value
    ).toBe('40')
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
  expect(enemyOptions()[0]).toBe(within(bosses).getAllByRole('option')[0])
  await closePicker()

  await searchEnemies('dead end butcher')
  expect(
    within(screen.getByRole('group', { name: 'Bosses' })).getByRole('option', {
      name: /^Dead End Butcher/,
    })
  ).toBeTruthy()
  // Also an enemy that the game doesn't tag as a boss.
  fireEvent.change(searchField(), { target: { value: 'heavy striker mk' } })
  await waitFor(() => expect(enemyOptions()).toHaveLength(1))
  expect(
    within(screen.getByRole('group', { name: 'Other enemies' })).getByRole(
      'option',
      { name: /^Heavy Striker MK II/ }
    )
  ).toBeTruthy()
  const count = within(screen.getByRole('dialog')).getByText(/choice$/)
  expect(count.textContent).toBe('1 choice')
  expect(within(count).getByText('1').tagName).toBe('STRONG')
  fireEvent.change(searchField(), {
    target: { value: 'covenant GUARD' },
  })
  // HakushinData c89ce79 monster/30044.json
  await waitFor(() => expect(enemyOptions()).toHaveLength(1))
  fireEvent.change(searchField(), {
    target: { value: 'the thrall' },
  })
  await waitFor(() => expect(enemyOptions()[0].textContent).toContain(thrall))
  const [option] = enemyOptions()
  for (const text of [
    'DEF 953',
    'Stun DMG Multiplier 200%',
    'RES Electric 40% · Ice, Physical, Wind -20%',
    'Daze RES, Anomaly Buildup RES Electric 20% · Ice, Physical, Wind -20%',
  ])
    expect(option.textContent).toContain(text)
  fireEvent.change(searchField(), {
    target: { value: 'xyz' },
  })
  await screen.findByText('No enemy has this name.')
  expect(enemyOptions()).toHaveLength(0)
}, 20000)

it('picks one of several variants with the keyboard', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  const variants = await searchEnemies('Drowned Ideal')
  // HakushinData c89ce79 has two variants of it with different values.
  expect(variants).toHaveLength(2)
  expect(variants[0].textContent).not.toBe(variants[1].textContent)
  const input = searchField()
  expect(document.activeElement).toBe(input)
  expect(input.getAttribute('aria-activedescendant')).toBe(variants[0].id)
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  expect(input.getAttribute('aria-activedescendant')).toBe(variants[1].id)
  fireEvent.keyDown(input, { key: 'Enter' })
  await pickerClosed()
  const { variantId } = savedEnemy(database).enemyPreset!
  expect(document.activeElement).toBe(
    enemyEditor().getByRole('button', { name: 'Change enemy' })
  )

  await searchEnemies('Drowned Ideal')
  const [first, second] = enemyOptions()
  expect(first.getAttribute('aria-selected')).toBe('false')
  expect(second.getAttribute('aria-selected')).toBe('true')
  fireEvent.click(first)
  expect(savedEnemy(database).enemyPreset!.variantId).not.toBe(variantId)
}, 20000)

it('keeps the player’s debuffs, and Undo restores the earlier enemy in one write', async () => {
  const { database } = setupAnby({})
  const debuffs = [
    enemyRow('resRed_', 'electric', 15),
    enemyRow('stun_', undefined, 35),
    enemyRow('defRed_', undefined, 25),
  ]
  const earlier = {
    enemyPreset: { ...heavyStriker, level: 50 },
    enemyDef: 700,
    enemyStunMultiplier: 125,
    enemyStats: [
      debuffs[0],
      enemyRow('res_', undefined, 10),
      debuffs[1],
      enemyRow('dazeRes_', 'electric', 0),
      enemyRow('anomBuildupRes_', 'lumiflux', 5),
      debuffs[2],
    ],
  }
  database.teams.setEnemy('Anby', earlier)
  await renderOptimize(database, false)
  await pickEnemy(thrall)
  expect(byTag(savedEnemy(database).enemyStats)).toEqual(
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
  expect(savedEnemy(database)).toEqual(earlier)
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
  await pickEnemy(thrall)
  expect(undo()).toBeTruthy()
  // Not a value of the enemy, so Undo wouldn't lose it.
  fireEvent.click(
    enemyEditor().getByRole('button', { name: /Enemy is Stunned/ })
  )
  expect(undo()).toBeTruthy()
  fireEvent.change(field('Enemy DEF'), { target: { value: '800' } })
  fireEvent.blur(field('Enemy DEF'))
  expect(undo()).toBeNull()
  expect(savedEnemy(database).enemyDef).toBe(800)

  await pickEnemy('Dead End Butcher')
  expect(undo()).toBeTruthy()
  await switchAgent('Anby', 'Billy')
  await waitFor(() => expect(field('Enemy DEF').value).toBe('1'), {
    timeout: 10000,
  })
  expect(undo()).toBeNull()
  await switchAgent('Billy', 'Anby')
  await waitFor(() => expect(field('Enemy DEF').value).not.toBe('1'))
  expect(undo()).toBeNull()
  expect(savedEnemy(database, 'Billy').enemyDef).toBe(1)
}, 30000)

it('names the enemy after a reload and an upload, and says when it was changed', async () => {
  const { database } = setupAnby({})
  const view = await renderOptimize(database, false)
  await pickEnemy(thrall)
  const changed = () => enemyEditor().queryByText(/changed since you picked it/)
  expect(enemyEditor().getByText(thrall)).toBeTruthy()
  expect(changed()).toBeNull()
  view.unmount()

  const uploaded = new ZzzDatabase(1, createTestSandboxStorage())
  importZOOD(
    uploaded,
    JSON.parse(
      JSON.stringify(new ZzzDatabase(1, database.storage).exportZOOD())
    ),
    true,
    true
  )
  uploaded.dbMeta.set({ optCharKey: 'Anby' })
  await renderOptimize(uploaded, false)
  expect(await enemyEditor().findByText(thrall)).toBeTruthy()
  expect(changed()).toBeNull()

  const { enemyStats, ...enemy } = savedEnemy(uploaded)
  const edit = (update: object) =>
    act(() => {
      uploaded.teams.setEnemy('Anby', { ...enemy, enemyStats, ...update })
    })
  // The player's debuffs, the order of the rows and rows of 0% don't count.
  // Neither does how rows add up: these two make Electric RES 40%.
  edit({
    enemyStats: [
      enemyRow('resRed_', undefined, 15),
      enemyRow('stun_', undefined, 35),
      enemyRow('res_', 'fire', 0),
      enemyRow('dazeRes_', undefined, 0),
      enemyRow('res_', 'electric', 0.1),
      enemyRow('res_', 'electric', 39.9),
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
      { enemyStats: [...enemyStats, enemyRow(q, 'fire', 5)] },
      { enemyStats: [...enemyStats, enemyRow(q, undefined, 5)] },
    ]),
  ]) {
    edit(update)
    expect(changed(), JSON.stringify(update)).toBeTruthy()
    edit({})
    expect(changed()).toBeNull()
  }
}, 30000)

it('compares the DEF with that of the level of the picked fight', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  await pickEnemy('Heavy Striker')
  const { enemyPreset } = savedEnemy(database)
  expect(enemyPreset).toEqual(heavyStriker)
  const changed = () => enemyEditor().queryByText(/changed since you picked it/)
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
    enemyStats: [enemyRow('res_', 'electric', 30)],
  }
  database.teams.setEnemy('Anby', enemy)
  const reopened = new ZzzDatabase(1, database.storage)
  await renderOptimize(reopened, false)
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  expect(
    enemyEditor().getByRole('button', { name: 'Choose enemy' })
  ).toBeTruthy()
  expect(enemyEditor().queryByText(/changed/)).toBeNull()
  expect(field('Enemy DEF').value).toBe('777')
  expect(savedEnemy(reopened)).toEqual(enemy)
}, 20000)

it('marks a picked enemy as changed when edited in the RES table and clears the notice when restored', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  await pickEnemy(thrall)
  const changed = () => enemyEditor().queryByText(/changed since you picked it/)
  expect(changed()).toBeNull()

  const electricRes =
    enemyEditor().getByLabelText<HTMLInputElement>('Electric RES%')
  expect(electricRes.value).toBe('40')

  // Clearing a cell marks the enemy as changed and withdraws Undo.
  fireEvent.change(electricRes, { target: { value: '' } })
  fireEvent.blur(electricRes)
  expect(electricRes.value).toBe('')
  expect(changed()).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()

  // Typing the preset value back restores the exact preset match.
  fireEvent.change(electricRes, { target: { value: '40' } })
  fireEvent.blur(electricRes)
  expect(electricRes.value).toBe('40')
  expect(changed()).toBeNull()
}, 20000)
