import type { DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import {
  type ICachedDisc,
  initialWengine,
  type ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import * as upgrades from '@genshin-optimizer/zzz/formula-ui/upgrades'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import {
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest'
import {
  addDisc,
  changeRow,
  changeRows,
  changesTried,
  clickWhatWouldHelp,
  linkEmptyInventory,
  renderOptimize,
  setupAnby,
  targetNow,
  targetTurboVolt,
} from './optimizeTestUtils'

// Only counts the calculations
vi.mock('@genshin-optimizer/zzz/formula-ui/upgrades', async (original) => {
  const module = await original<typeof upgrades>()
  return { ...module, tryChanges: vi.fn(module.tryChanges) }
})

// The first render imports the sheets and the Optimize panel. On a busy machine
// that takes seconds, so keep it out of the first test's time limit.
beforeAll(async () => {
  const { unmount } = await renderOptimize(setupAnby({}).database)
  unmount()
}, 60000)

beforeEach(() => void vi.mocked(upgrades.tryChanges).mockClear())
afterEach(() => vi.unstubAllGlobals())

const rolls = 'One more substat roll'

/**
 * Anby with a W-Engine and a hit that scales with ATK, CRIT and PEN. Everything
 * is at its maximum, so that only discs are left to change.
 */
function setup() {
  const { database } = setupAnby({})
  targetTurboVolt(database)
  const max = { basic: 12, dodge: 12, assist: 12, special: 12, chain: 12 }
  database.chars.set('Anby', { ...max, core: 6, mindscape: 6 })
  database.wengines.new({
    ...initialWengine('DemaraBatteryMarkII'),
    phase: 5,
    location: 'Anby',
  })
  /** Slot 2 alone leaves nine substats to roll, as flat ATK is its main stat. */
  const wear = (slotKey: DiscSlotKey, change?: Partial<ICachedDisc>) =>
    addDisc(database, slotKey, { level: 15, location: 'Anby', ...change })
  return { database, wear }
}

async function open(database: ZzzDatabase) {
  await renderOptimize(database)
  await clickWhatWouldHelp()
  return screen.getByRole('region', { name: 'What would help' })
}

/** The number at the end of a row, or 0 for no gain */
const gain = (row: string) =>
  row.endsWith('No gain') ? 0 : Number(row.match(/([+-][\d.]+)%$/)![1])

function expectSorted(rows: string[]) {
  const gains = rows.map(gain)
  expect(gains).toEqual([...gains].sort((a, b) => b - a))
}

it('ranks each substat roll and other main stat, and says what the numbers mean', async () => {
  const { database, wear } = setup()
  wear('2')
  wear('4', { mainStatKey: 'atk_', rarity: 'A', level: 12 })
  wear('6', { mainStatKey: 'def_' })
  const before = JSON.stringify(database.storage.entries)
  const panel = await open(database)
  // Ten substats, two main stats in slot 4 and five in slot 6
  await changesTried(17)

  const rollRows = changeRows(rolls)
  expect(rollRows).toHaveLength(10)
  expectSorted(rollRows)
  expect(gain(changeRow(rolls, 'CRIT Rate'))).toBeGreaterThan(0)
  expect(changeRow(rolls, 'Anomaly Proficiency')).toMatch(/No gain$/)

  const slot4 = changeRows('Slot 4 main stat')
  expect(slot4.map((row) => row.replace(/(No gain|[+-][\d.]+%)$/, ''))).toEqual(
    expect.arrayContaining(['HP%', 'DEF%'])
  )
  // The hit loses the ATK of the current main stat.
  for (const row of slot4) expect(gain(row)).toBeLessThan(0)
  const slot6 = changeRows('Slot 6 main stat')
  expect(slot6).toHaveLength(5)
  expectSorted(slot6)
  expect(slot6[0]).toMatch(/^ATK%\+[\d.]+%$/)
  expect(changeRow('Slot 6 main stat', 'Impact%')).toMatch(/No gain$/)
  expect(screen.queryByRole('list', { name: 'Slot 5 main stat' })).toBeNull()

  for (const text of [
    /Instead of ATK%, at the same rank and level: A-Rank, Lv\. 12/,
    /already has them as substats: CRIT Rate%, CRIT DMG%, Anomaly Proficiency/,
    /Your discs stay the same except for the one change/,
    /A roll as large as on an S-Rank disc/,
    /relative to the target\u2019s current value/,
    /“Upgrade candidates” compares the discs you own/,
    /TargetBasic Attack: Turbo Volt/,
    /SquadAnby/,
    /EnemyDEF \d+.*Not stunned/,
  ])
    expect(panel.textContent).toMatch(text)
  expect(panel.textContent).not.toMatch(/NaN|Infinity|denny|material/i)
  expect(JSON.stringify(database.storage.entries)).toBe(before)
}, 30000)

const crit = { key: 'crit_', upgrades: 1 } as const

it('gives the gain that making the change brings, and follows every edit', async () => {
  const { database, wear } = setup()
  database.chars.getOrCreate('Nicole')
  const id = wear('2', { substats: [crit] })
  await open(database)
  await changesTried(9)
  const now = targetNow()
  const promised = gain(changeRow(rolls, 'CRIT Rate'))
  expect(promised).toBeGreaterThan(0)
  await act(async () => {
    database.discs.set(id, { substats: [{ ...crit, upgrades: 2 }] })
  })
  await changesTried(9)
  expect(Math.abs((targetNow() / now - 1) * 100 - promised)).toBeLessThan(0.06)

  const { calls } = vi.mocked(upgrades.tryChanges).mock
  const { teams } = database
  for (const edit of [
    () => teams.setTeammate('Anby', 'Nicole', 0),
    () => teams.set('Anby', { enemyDef: 100 }),
    () => teams.setConditional('Anby', 'enemy', 'isStunned', 'Anby', null, 1),
    () => teams.setTargetSettings('Anby', { critMode: 'crit' }),
  ]) {
    const before = calls.length
    await act(async () => void edit())
    await waitFor(() => expect(calls.length).toBe(before + 1))
    await changesTried(9)
  }
  // Every hit is critical now, so more CRIT Rate is worth nothing.
  expect(changeRow(rolls, 'CRIT Rate')).toMatch(/No gain$/)
}, 30000)

it('says which substat no equipped disc can have', async () => {
  const { database, wear } = setup()
  wear('4', { mainStatKey: 'atk_', substats: [] })
  const panel = await open(database)
  // Nine substats and five main stats
  await changesTried(14)
  expect(panel.textContent).toContain(
    'Left out, because it\u2019s the main stat of every equipped disc: ATK%'
  )
  expect(changeRow(rolls, 'ATK%')).toBeUndefined()
  await act(async () => void wear('5', { mainStatKey: 'pen_' }))
  await changesTried(24)
  expect(changeRow(rolls, 'ATK%')).toBeTruthy()
  expect(panel.textContent).not.toContain('main stat of every equipped disc')
}, 30000)

it('drops old numbers at once when the setup changes', async () => {
  const { database, wear } = setup()
  wear('2', { substats: [] })
  await open(database)
  await changesTried(9)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  onTestFinished(() => void vi.useRealTimers())
  await act(async () => void database.teams.set('Anby', { enemyDef: 0 }))
  expect(screen.getByText('Calculating…')).toBeTruthy()
  const progress = { name: 'Calculated changes' }
  expect(screen.getByRole('progressbar', progress)).toBeTruthy()
  expect(changeRows(rolls)).toHaveLength(9)
  for (const row of changeRows(rolls)) expect(row).toMatch(/…$/)
  await act(async () => void (await vi.runAllTimersAsync()))
  vi.useRealTimers()
  await changesTried(9)
  expect(screen.queryByRole('progressbar', progress)).toBeNull()
}, 30000)

it('calculates nothing while it is closed, or when only a lock changes', async () => {
  const { database, wear } = setup()
  const id = wear('2')
  await renderOptimize(database)
  const { tryChanges } = upgrades
  const edit = (enemyDef: number) =>
    act(async () => void database.teams.set('Anby', { enemyDef }))
  await edit(100)
  expect(tryChanges).not.toHaveBeenCalled()
  await clickWhatWouldHelp()
  await changesTried(9)
  expect(tryChanges).toHaveBeenCalledTimes(1)
  await act(async () => void database.discs.set(id, { lock: true }))
  expect(tryChanges).toHaveBeenCalledTimes(1)
  await clickWhatWouldHelp()
  await edit(200)
  expect(tryChanges).toHaveBeenCalledTimes(1)
  expect(screen.queryByText(/changes calculated/)).toBeNull()
}, 30000)

it('works for a stat, also one that is 0', async () => {
  const { database, wear } = setup()
  wear('5', { mainStatKey: 'hp_', substats: [] })
  const target = (name: string) =>
    database.teams.setTargetHit('Anby', { sheet: 'stat', name, dim: 'final' })
  target('atk')
  const panel = await open(database)
  // Nine substats and nine main stats
  await changesTried(18)
  expect(gain(changeRow(rolls, 'ATK%'))).toBeGreaterThan(0)
  expect(changeRow(rolls, 'CRIT Rate')).toMatch(/No gain$/)
  // A small gain isn't none.
  await act(async () => {
    const atk = { q: 'atk', qt: 'combat' } as const
    database.teams.setBonusStat('Anby', atk, 100000, false)
  })
  await changesTried(18)
  expect(changeRow(rolls, 'ATK<')).toBe('ATK<0.1%')
  await act(async () => void target('pen_'))
  await changesTried(18)
  // From 0 there is no percentage of the current value.
  expect(changeRows('Slot 5 main stat')[0]).toMatch(
    /^PEN Ratio%?0% \u2192 24(\.0)?%$/
  )
  expect(changeRows(rolls).every((row) => row.endsWith('No gain'))).toBe(true)
  expect(panel.textContent).not.toMatch(/NaN|Infinity|∞/)
}, 30000)

it('says what is missing without an active target or discs, and leads there', async () => {
  const { database, wear } = setup()
  // A hit of an Agent who isn't in the squad.
  database.teams.setTargetHit('Anby', {
    sheet: 'Nicole',
    name: 'standardDmgInst',
    dim: 'standardDmg',
  })
  const panel = within(await open(database))
  expect(panel.getByText(/target is unavailable/)).toBeTruthy()
  expect(panel.getByText(/wears no Drive Discs/)).toBeTruthy()
  expect(panel.queryByLabelText('What the numbers use')).toBeNull()
  fireEvent.click(panel.getByRole('button', { name: 'Choose target' }))
  expect(
    await screen.findByRole('combobox', { name: 'Search targets' })
  ).toBeTruthy()
  // With only a W-Engine, the target has a value but no disc to change.
  await act(async () => targetTurboVolt(database))
  expect(panel.queryByRole('button', { name: 'Choose target' })).toBeNull()
  expect(panel.getByText(/wears no Drive Discs/)).toBeTruthy()
  expect(panel.getByRole('button', { name: 'Equip gear' })).toBeTruthy()
  expect(targetNow()).toBeGreaterThan(0)
  expect(panel.queryByRole('list')).toBeNull()
  await act(async () => void wear('2'))
  await changesTried(9)
  expect(panel.queryByText(/wears no Drive Discs/)).toBeNull()
}, 30000)

it('works while Live Import locks the inventory', async () => {
  const { database, wear } = setup()
  await linkEmptyInventory(database)
  // The link removed the gear that the game doesn't have.
  wear('2')
  await open(database)
  expect(database.canEditInventory()).toBe(false)
  const before = JSON.stringify(database.storage.entries)
  await changesTried(9)
  expect(gain(changeRow(rolls, 'CRIT Rate'))).toBeGreaterThan(0)
  expect(JSON.stringify(database.storage.entries)).toBe(before)
}, 30000)
