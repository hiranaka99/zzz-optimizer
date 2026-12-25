import {
  type DiscSlotKey,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  type ICachedDisc,
  initialWengine,
  type OptConfig,
  type ZzzDatabase,
  importZOOD,
} from '@genshin-optimizer/zzz/db'
import { enemyAttributes, getEnemy } from '@genshin-optimizer/zzz/stats/enemies'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, onTestFinished, vi } from 'vitest'
import { enemyRow, heavyStriker } from './enemyPickerTestUtils'
import {
  addDisc,
  linkEmptyInventory,
  renderOptimize,
  setupAnby,
  targetNow,
  targetTurboVolt,
  upgradeRows,
  upgradesChecked,
} from './optimizeTestUtils'

// The first render imports the sheets and the Optimize panel. On a busy machine
// that takes seconds, so keep it out of the first test's time limit.
beforeAll(async () => {
  const { unmount } = await renderOptimize(setupAnby({}).database)
  unmount()
}, 60000)

afterEach(() => vi.unstubAllGlobals())

const anyDisc = {
  slot4: discSlotToMainStatKeys['4'],
  slot5: discSlotToMainStatKeys['5'],
  slot6: discSlotToMainStatKeys['6'],
} satisfies Partial<OptConfig>

/** Anby with a W-Engine and a hit that scales with ATK, CRIT and PEN. */
function setup(filters: Partial<OptConfig> = {}) {
  const { database, configId } = setupAnby({ ...anyDisc, ...filters })
  targetTurboVolt(database)
  database.wengines.new({
    ...initialWengine('DemaraBatteryMarkII'),
    location: 'Anby',
  })
  const add = (slotKey: DiscSlotKey, change?: Partial<ICachedDisc>) =>
    addDisc(database, slotKey, change)
  return { database, configId, add }
}

async function openCandidates(database: ZzzDatabase) {
  const view = await renderOptimize(database)
  await clickOpen()
  return view
}
async function clickOpen() {
  const toggle = screen.getByRole('button', { name: 'Upgrade candidates' })
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  await act(async () => {
    fireEvent.click(toggle)
  })
}
const checked = (count: number | string) =>
  upgradesChecked(new RegExp(`^${count} discs? checked`))

it('ranks unlevelled, partly levelled and finished discs, and says what the numbers mean', async () => {
  const { database, add } = setup()
  const three = [
    { key: 'crit_', upgrades: 1 },
    { key: 'crit_dmg_', upgrades: 1 },
    { key: 'pen', upgrades: 1 },
  ] as const
  // Slot 2 gives ATK, slot 1 HP and slot 3 DEF, which this hit doesn't use.
  add('2', { level: 15, substats: [] })
  add('1', { substats: [...three] })
  add('3', { level: 12 })
  add('1', { level: 0 })
  add('2', { rarity: 'B' })
  const before = JSON.stringify(database.storage.entries)
  await openCandidates(database)
  await checked(5)
  const list = upgradeRows()
  expect(list).toHaveLength(5)

  expect(list[0]).toMatch(/Slot 2.*Swing Jazz.*S-Rank · Lv\. 15\/15/)
  expect(list[0]).toMatch(/Gain\+[\d.]+%/)
  expect(list[0]).not.toMatch(/chance|average|case/i)

  // The rank sets the maximum level.
  expect(list[1]).toMatch(/Slot 2.*B-Rank · Lv\. 0\/9/)
  // Five more rolls beat the one that a Lv. 12 disc has left.
  expect(list[2]).toMatch(/Slot 1.*Lv\. 0\/15/)
  expect(list[3]).toMatch(/Slot 3.*Lv\. 12\/15/)
  for (const row of list.slice(1, 4))
    expect(row).toMatch(
      /Average gain\+[\d.]+%.*Chance to beat100%.*Best case\+[\d.]+%/
    )

  // Its odds are unknown, so it comes last although its best case may be higher.
  expect(list[4]).toMatch(/Slot 1.*Best case\+[\d.]+%.*Worst case\+[\d.]+%/)
  expect(list[4]).not.toMatch(/chance|average/i)

  const panel = screen.getByRole('region', { name: 'Upgrade candidates' })
  for (const text of [
    /only one disc is swapped at a time.*full search may find more/i,
    /cover every way the remaining rolls can fall/i,
    /equally likely to be raised.*unverified/i,
    /TargetBasic Attack: Turbo Volt/,
    /SquadAnby/,
    /EnemyDEF \d+.*Not stunned/,
  ])
    expect(panel.textContent).toMatch(text)
  expect(panel.textContent).not.toMatch(/denny|material|minutes/i)
  expect(JSON.stringify(database.storage.entries)).toBe(before)
}, 30000)

/** The first number after a label in a row, such as its best case. */
const numberAfter = (row: string, label: string) =>
  Number(row.match(new RegExp(`${label}([+-]?[\\d.]+)`))![1])

it('gives the gain that equipping the disc brings, and says what each disc is compared with', async () => {
  const { database, add } = setup()
  const worn = add('2', { level: 6, location: 'Anby' })
  const better = add('2', {
    level: 15,
    substats: [
      { key: 'crit_', upgrades: 4 },
      { key: 'crit_dmg_', upgrades: 3 },
      { key: 'atk_', upgrades: 1 },
      { key: 'pen', upgrades: 1 },
    ],
  })
  add('3')
  await openCandidates(database)
  await checked(3)
  const find = (name: RegExp) => upgradeRows().find((row) => name.test(row))!
  const finished = find(/Slot 2.*Lv\. 15\/15/)
  expect(finished).toContain(
    'The equipped disc counts as it is now, at Lv. 6 of 15.'
  )
  expect(find(/Slot 2.*Lv\. 6\/15.*Worn by Anby/)).toContain(
    'Already equipped. Compared with itself as it is now, at Lv. 6.'
  )
  expect(find(/Slot 3/)).toContain('Compared with an empty slot.')

  const before = targetNow()
  await act(async () => database.discs.set(better, { location: 'Anby' }))
  // The finished disc is now what the others are compared with.
  await checked(2)
  expect(numberAfter(finished, 'Gain')).toBeCloseTo(
    (targetNow() / before - 1) * 100,
    1
  )
  const old = find(/Slot 2/)
  expect(old).not.toMatch(/counts as it is now|already equipped/i)
  expect(numberAfter(old, 'Average gain')).toBeLessThan(0)
  expect(database.discs.get(worn)?.location).toBe('')
}, 30000)

// One roll of HP and ATK in ZZZ 3.4: 75 and 13 on A-Rank discs, 37 and 6 on
// B-Rank ones.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/RandPropertyLibraryTemplateTb.json#L453-L572
it('shows the flat HP and ATK of A-Rank and B-Rank discs', async () => {
  const { database, add } = setup()
  const substats: ICachedDisc['substats'] = [
    { key: 'hp', upgrades: 2 },
    { key: 'atk', upgrades: 1 },
  ]
  add('3', { rarity: 'A', level: 12, substats })
  add('3', { rarity: 'B', level: 9, substats })
  await openCandidates(database)
  await checked(2)
  const row = (rank: string) =>
    upgradeRows().find((row) => row.includes(`${rank}-Rank`))
  expect(row('A')).toMatch(/HP 150 \(\+1\)ATK 13(?!\d)/)
  expect(row('B')).toMatch(/HP 74 \(\+1\)ATK 6(?!\d)/)
}, 30000)

it('follows the search’s disc filters, except for its level range', async () => {
  const { database, configId, add } = setup({ slot4: ['atk_'] })
  database.chars.getOrCreate('Billy')
  expect(database.optConfigs.get(configId)?.levelLow).toBe(15)
  add('4', { mainStatKey: 'atk_' })
  add('4', { mainStatKey: 'def_' })
  add('4', { mainStatKey: 'atk_', setKey: 'ChaosJazz' })
  add('4', { mainStatKey: 'atk_', location: 'Billy' })
  await openCandidates(database)
  await checked(2)
  expect(upgradeRows().join()).not.toMatch(/DEF|Billy/)
  const change = (filters: Partial<OptConfig>) =>
    act(async () => void database.optConfigs.set(configId, filters))
  await change({ useEquipped: true })
  await checked(3)
  expect(upgradeRows().join()).toContain('Worn by Billy')
  await change({ setFilter4: ['SwingJazz'], setFilter2: ['ThunderMetal'] })
  await checked(2)
  expect(upgradeRows().join()).not.toContain('Chaos Jazz')
  await change({ slot4: ['crit_'] })
  expect(
    await screen.findByText(/No disc in your inventory passes/)
  ).toBeTruthy()
  expect(
    screen.queryByRole('list', { name: 'Discs by average gain' })
  ).toBeNull()
}, 30000)

it('says what is missing without an active target or gear, and leads there', async () => {
  const { database } = setupAnby(anyDisc)
  // A hit of an Agent who isn't in the squad.
  database.teams.setTargetHit('Anby', {
    sheet: 'Nicole',
    name: 'standardDmgInst',
    dim: 'standardDmg',
  })
  await openCandidates(database)
  const panel = within(
    screen.getByRole('region', { name: 'Upgrade candidates' })
  )
  expect(panel.getByText(/target is unavailable/)).toBeTruthy()
  expect(panel.getByText(/wears no gear/)).toBeTruthy()
  expect(panel.queryByRole('list', { name: /average gain/ })).toBeNull()
  fireEvent.click(panel.getByRole('button', { name: 'Choose target' }))
  expect(
    await screen.findByRole('combobox', { name: 'Search targets' })
  ).toBeTruthy()
  await act(async () => targetTurboVolt(database))
  expect(panel.queryByRole('button', { name: 'Choose target' })).toBeNull()
  // jsdom has no scrolling.
  const scroll = vi.fn()
  Element.prototype.scrollIntoView = scroll
  onTestFinished(() => {
    delete (Element.prototype as Partial<Element>).scrollIntoView
  })
  await act(async () => {
    fireEvent.click(panel.getByRole('button', { name: 'Equip gear' }))
  })
  await waitFor(() =>
    expect(
      screen.getByRole('tab', { name: 'Setup' }).getAttribute('aria-selected')
    ).toBe('true')
  )
  expect(scroll.mock.contexts[0]).toBe(
    screen.getByRole('region', { name: 'Equip' })
  )
}, 30000)

it('works through hundreds of discs step by step, and drops old work when the setup changes', async () => {
  const { database, add } = setup()
  const count = 400
  for (let i = 0; i < count; i++)
    add('2', { level: i % 15, substats: [{ key: 'crit_', upgrades: 1 }] })
  await renderOptimize(database)
  // Hold the timers between the steps, however fast or slow the machine is.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  onTestFinished(() => void vi.useRealTimers())
  await clickOpen()
  // The page still answers while the discs are being checked.
  expect(
    screen.getByRole('progressbar', { name: 'Checked discs' })
  ).toBeTruthy()
  expect(screen.getByText('Checking discs…')).toBeTruthy()
  const old = targetNow()
  await act(async () => void database.teams.set('Anby', { enemyDef: 0 }))
  expect(screen.queryByText(/discs checked/)).toBeNull()
  await act(async () => void (await vi.runAllTimersAsync()))
  vi.useRealTimers()
  await checked(count)
  expect(
    screen.queryByRole('progressbar', { name: 'Checked discs' })
  ).toBeNull()
  expect(targetNow()).toBeGreaterThan(old)
  expect(upgradeRows()).toHaveLength(20)

  // The next rows take the focus, so the keyboard continues there.
  const more = screen.getByRole('button', { name: 'Show 20 more' })
  await act(async () => fireEvent.click(more))
  expect(upgradeRows()).toHaveLength(40)
  const list = screen.getByRole('list', { name: 'Discs by average gain' })
  expect(document.activeElement).toBe(list.children[20])

  fireEvent.click(screen.getByRole('button', { name: 'Upgrade candidates' }))
  expect(
    screen.queryByRole('list', { name: 'Discs by average gain' })
  ).toBeNull()
}, 60000)

it('keeps the list when a piece of gear is locked or dated, but not when the gear changes', async () => {
  const { database, add } = setup()
  const worn = add('1', { level: 6, location: 'Anby' })
  const candidate = add('2')
  // As stored before discs had a date
  const undated = database.discs.values.map((disc) => ({
    ...disc,
    addedDate: undefined,
  }))
  database.discs.clear()
  for (const disc of undated) database.discs.set(disc.id, disc)
  await openCandidates(database)
  await checked(2)
  const list = upgradeRows()
  const engine = database.wengines.keys[0]
  for (const lock of [
    () => database.discs.set(worn, { lock: true }),
    () => database.discs.set(candidate, { lock: true }),
    () => database.discs.set(candidate, { trash: true }),
    () => database.wengines.set(engine, { lock: true }),
    () => {
      const backup = database.exportZOOD()
      const discs = backup.discs!.map((disc) => ({ ...disc, addedDate: 5 }))
      importZOOD(database, { ...backup, discs }, true, false)
    },
    // Not a candidate, as another Agent's gear is left out
    () => add('3', { location: 'Billy' }),
  ]) {
    await act(async () => void lock())
    expect(screen.queryByText('Checking discs…')).toBeNull()
    expect(upgradeRows()).toEqual(list)
  }
  expect(database.discs.get(worn)).toMatchObject({ lock: true, addedDate: 5 })
  expect(database.wengines.get(engine)?.lock).toBe(true)

  act(() => void database.discs.set(candidate, { level: 3 }))
  expect(screen.getByText('Checking discs…')).toBeTruthy()
  await checked(2)
  expect(upgradeRows().join()).toMatch(/Slot 2.*Lv\. 3\/15/)
  act(() => void database.wengines.set(engine, { level: 50 }))
  expect(screen.getByText('Checking discs…')).toBeTruthy()
  await checked(2)
}, 30000)

it('gives every reason why there is nothing to compare', async () => {
  const { database, add } = setup()
  add('2', { level: 15, location: 'Anby' })
  await openCandidates(database)
  expect(
    await screen.findByText(
      /^No disc in your inventory passes.*disc filters.*worn by another agent.*already worn by this agent at its maximum level/
    )
  ).toBeTruthy()
}, 30000)

it('names the picked enemy without comparing the discs again', async () => {
  const { database, add } = setup()
  add('2')
  const { values } = getEnemy(heavyStriker, 50)!
  database.teams.setEnemy('Anby', {
    enemyDef: values.def,
    enemyStunMultiplier: values.stunMultiplier,
    enemyStats: (['res_', 'dazeRes_', 'anomBuildupRes_'] as const).flatMap(
      (q) =>
        enemyAttributes.map((attribute) =>
          enemyRow(q, attribute, values[q][attribute])
        )
    ),
  })
  await openCandidates(database)
  await checked(1)
  const enemy = () =>
    within(screen.getByLabelText('What the numbers use')).getByText('Enemy')
      .nextElementSibling!.textContent
  expect(enemy()).toMatch(/^DEF 639/)

  // A pick with the same values only names the enemy.
  act(() => {
    database.teams.set('Anby', { enemyPreset: { ...heavyStriker, level: 50 } })
  })
  expect(screen.queryByText('Checking discs…')).toBeNull()
  await waitFor(() => expect(enemy()).toMatch(/^Heavy Striker · DEF 639/))
  expect(screen.queryByText('Checking discs…')).toBeNull()

  act(() => {
    database.teams.set('Anby', { enemyDef: 640 })
  })
  expect(screen.getByText('Checking discs…')).toBeTruthy()
  expect(enemy()).toMatch(/^Heavy Striker \(values changed\) · DEF 640/)
}, 30000)

it('works while Live Import locks the inventory', async () => {
  const { database, add } = setup()
  add('2')
  await linkEmptyInventory(database)
  add('2')
  database.wengines.new({
    ...initialWengine('DemaraBatteryMarkII'),
    location: 'Anby',
  })
  await openCandidates(database)
  expect(database.canEditInventory()).toBe(false)
  const before = JSON.stringify(database.storage.entries)
  await checked('\\d+')
  expect(upgradeRows().length).toBeGreaterThan(0)
  expect(JSON.stringify(database.storage.entries)).toBe(before)
}, 60000)
