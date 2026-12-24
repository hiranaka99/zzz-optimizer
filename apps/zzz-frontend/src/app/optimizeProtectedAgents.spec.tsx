import {
  allDiscSlotKeys,
  type CharacterKey,
  type DiscSlotKey,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  initialWengine,
  loadLiveImport,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import initial from '@genshin-optimizer/zzz/db/liveImport/examples/01-initial-connection.json'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, onTestFinished, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import { renderRoster } from './characterTestUtils'
import { renderOptimize, setupAnby, targetTurboVolt } from './optimizeTestUtils'

// The first render imports the sheets and the Optimize panel. On a busy machine
// that takes seconds, so keep it out of the first test's time limit.
beforeAll(async () => {
  const { unmount } = await renderOptimize(setupAnby({}).database)
  unmount()
}, 60000)

afterEach(() => vi.unstubAllGlobals())

/** Anby can use free gear, and the gear that Billy and Nicole wear. */
async function openPage(prepare?: (database: ZzzDatabase) => void) {
  vi.stubGlobal('Worker', SolverWorker)
  const { database } = setupAnby({
    optWengine: true,
    useEquipped: true,
    useEquippedWengine: true,
  })
  targetTurboVolt(database)
  for (const key of ['Billy', 'Nicole', 'Ben'] as const)
    database.chars.getOrCreate(key)
  const addDisc = (slotKey: DiscSlotKey, location: CharacterKey | '') =>
    database.discs.new({
      slotKey,
      setKey:
        slotKey === '5' || slotKey === '6'
          ? 'BloodwingNocturne'
          : 'AstralVoice',
      rarity: 'S',
      mainStatKey: discSlotToMainStatKeys[slotKey][0],
      level: 15,
      substats: [{ key: 'crit_', upgrades: 2 }],
      location,
      lock: false,
      trash: false,
    })
  for (const slot of allDiscSlotKeys) addDisc(slot, '')
  addDisc('1', 'Nicole')
  addDisc('6', 'Billy')
  for (const location of ['', 'Billy'] as const)
    database.wengines.new({
      ...initialWengine('DemaraBatteryMarkII'),
      location,
    })
  prepare?.(database)
  const view = await renderOptimize(database)
  const protect = (key: CharacterKey, keepGear = true) =>
    act(() => {
      database.charMeta.set(key, { keepGear })
    })
  const keepsGear = () =>
    database.chars.keys.filter((key) => database.charMeta.get(key).keepGear)
  return { database, protect, keepsGear, ...view }
}

const activeFilters = () =>
  screen.queryAllByRole('button', { name: /^\d protected agents? · / })
const list = () => screen.getByRole('dialog', { name: 'Protected agents' })
const switches = () =>
  within(
    within(list()).getByRole('group', { name: 'Keep this Agent’s gear' })
  ).getAllByRole<HTMLInputElement>('switch')
const agentsOn = () =>
  switches().map(
    ({ labels, checked }) =>
      `${labels![0].textContent}: ${checked ? 'on' : 'off'}`
  )
const toggle = (name: string) =>
  fireEvent.click(within(list()).getByRole('switch', { name }))
/** A press of Enter or Space on a focused button also clicks it. */
const press = (button: HTMLElement) => {
  act(() => button.focus())
  fireEvent.click(button)
}
const pressEscape = () =>
  act(async () => {
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  })

it('changes who is protected from the active filter, also Agents who wear nothing', async () => {
  const { protect, keepsGear } = await openPage()
  protect('Ben')
  const [filter] = activeFilters()
  expect(filter.textContent).toBe('1 protected agent · Ben')
  press(filter)
  // Anby wears nothing. Ben doesn't either, but his switch is on.
  expect(agentsOn()).toEqual(['Ben: on', 'Billy: off', 'Nicole: off'])
  toggle('Billy')
  toggle('Ben')
  // Rows don't move or go away under the pointer.
  expect(agentsOn()).toEqual(['Ben: off', 'Billy: on', 'Nicole: off'])
  expect(keepsGear()).toEqual(['Billy'])
  await pressEscape()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(activeFilters()[0])
  expect(activeFilters().map((button) => button.textContent)).toEqual([
    '1 protected agent · Billy',
    '1 protected agent · Billy',
  ])
  press(activeFilters()[1])
  expect(agentsOn()).toEqual(['Billy: on', 'Nicole: off'])
  await pressEscape()
}, 60000)

it('keeps the list open and then moves focus to the filters when the last protected Agent goes', async () => {
  const { protect } = await openPage()
  protect('Billy')
  for (const [index, name] of [
    [0, 'W-Engine filters and conditionals'],
    [1, 'Disc filters'],
  ] as const) {
    press(activeFilters()[index])
    toggle('Billy')
    expect(agentsOn()).toEqual(['Billy: off', 'Nicole: off'])
    // Back on, the filter is a new button.
    toggle('Billy')
    await pressEscape()
    expect(document.activeElement).toBe(activeFilters()[index])
    press(activeFilters()[index])
    toggle('Billy')
    fireEvent.click(within(list()).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(activeFilters()).toEqual([])
    expect(document.activeElement).toBe(screen.getByRole('button', { name }))
    protect('Billy')
  }
}, 60000)

it('protects the first Agent from either filter dialog, and updates its counts right away', async () => {
  const { keepsGear } = await openPage()
  expect(activeFilters()).toEqual([])
  for (const [name, agent, count] of [
    ['Disc filters', 'Nicole', () => 'Disc 1'],
    ['W-Engine filters and conditionals', 'Billy', () => /^Stun,/],
  ] as const) {
    const opener = screen.getByRole('button', { name })
    press(opener)
    const dialog = screen.getByRole('dialog', { name })
    const eligible = () => {
      const label = count()
      return typeof label === 'string'
        ? within(dialog).getByText(label).textContent
        : within(dialog).getByRole('button', { name: label, hidden: true })
            .textContent
    }
    expect(eligible()).toMatch(/2$/)
    const change = await within(dialog).findByRole(
      'button',
      { name: 'Protected agents' },
      { timeout: 20000 }
    )
    press(change)
    toggle(agent)
    expect(eligible()).toMatch(/1$/)
    // Escape closes one dialog at a time.
    await pressEscape()
    expect(screen.getByRole('dialog')).toBe(dialog)
    expect(document.activeElement).toBe(change)
    await pressEscape()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(opener)
  }
  expect(keepsGear()).toEqual(['Billy', 'Nicole'])
  expect(activeFilters()[0].textContent).toBe(
    '2 protected agents · Billy, Nicole'
  )
}, 60000)

const protectSquad = () =>
  fireEvent.click(
    within(list()).getByRole('button', { name: 'Protect this squad' })
  )
const squadMessage = () => within(list()).getByRole('status').textContent

it('protects each member of the current squad once, without a link to the squad', async () => {
  const { database, protect, keepsGear } = await openPage()
  const setTeammate = (key: CharacterKey) =>
    act(async () => {
      database.teams.setTeammate('Anby', key, 0)
      await vi.dynamicImportSettled()
    })
  await setTeammate('Ben')
  protect('Nicole')
  press(activeFilters()[0])
  expect(squadMessage()).toBe('')
  protectSquad()
  // The Agent being optimized is a member too, and nobody loses protection.
  expect(agentsOn()).toEqual([
    'Anby: on',
    'Ben: on',
    'Billy: off',
    'Nicole: on',
  ])
  expect(squadMessage()).toBe('Every member of this squad is protected.')
  toggle('Nicole')
  await pressEscape()
  expect(keepsGear().sort()).toEqual(['Anby', 'Ben'])

  await setTeammate('Billy')
  expect(keepsGear().sort()).toEqual(['Anby', 'Ben'])
  press(activeFilters()[0])
  expect(squadMessage()).toBe('')
  expect(agentsOn()).toEqual([
    'Anby: on',
    'Ben: on',
    'Billy: off',
    'Nicole: off',
  ])
}, 60000)

it('marks the results as previous, or says why a running search stopped', async () => {
  const { database } = await openPage()
  const optimize = () =>
    fireEvent.click(screen.getByRole('button', { name: /^optimize$/i }))
  const openList = async () => {
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Disc filters' }))
    })
    press(screen.getByRole('button', { name: 'Protected agents' }))
  }
  optimize()
  await screen.findByText(/Build 1:/, {}, { timeout: 10000 })
  const previous = () => screen.queryByText(/previous search/i)
  await openList()
  // Ben wears nothing, so the search loses nothing.
  act(() => {
    database.charMeta.set('Ben', { keepGear: true })
  })
  expect(previous()).toBeNull()
  toggle('Nicole')
  expect(previous()).toBeTruthy()
  await pressEscape()
  await pressEscape()

  // It never answers, so the search goes on until an edit stops it. The page
  // keeps the worker of the first search, so a new one wouldn't be used.
  vi.spyOn(SolverWorker.prototype, 'postMessage').mockImplementation(() => {})
  onTestFinished(() => {
    vi.restoreAllMocks()
  })
  optimize()
  await screen.findByRole('progressbar')
  await openList()
  toggle('Ben')
  expect(screen.queryByText(/^Search stopped/)).toBeNull()
  toggle('Nicole')
  expect(screen.getByText(/^Search stopped/).textContent).toBe(
    'Search stopped because the protected agents changed.'
  )
}, 60000)

it('can protect the squad while nobody wears gear', async () => {
  const { keepsGear } = await openPage(({ discs, wengines }) => {
    for (const { id } of discs.values) discs.set(id, { location: '' })
    for (const { id } of wengines.values) wengines.set(id, { location: '' })
  })
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Disc filters' }))
  })
  press(screen.getByRole('button', { name: 'Protected agents' }))
  expect(within(list()).getByText('No agent wears gear.')).toBeTruthy()
  protectSquad()
  expect(agentsOn()).toEqual(['Anby: on'])
  expect(keepsGear()).toEqual(['Anby'])
}, 60000)

it('says that the squad is protected when a member isn’t in the roster', async () => {
  const { database } = await openPage((database) => {
    database.teams.setTeammate('Anby', 'Ben', 0)
    database.chars.remove('Ben')
  })
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Disc filters' }))
  })
  press(screen.getByRole('button', { name: 'Protected agents' }))
  expect(squadMessage()).toBe('')
  protectSquad()
  expect(database.charMeta.get('Ben').keepGear).toBe(true)
  expect(squadMessage()).toBe('Every member of this squad is protected.')
}, 60000)

it('works while Live Import locks the inventory, and shows in the Agent editor', async () => {
  vi.stubGlobal('origin', 'http://localhost:4200')
  vi.stubGlobal(
    'WebSocket',
    class {
      close() {}
    }
  )
  localStorage.setItem('zzzLiveImportEnabled', 'true')
  onTestFinished(() => localStorage.removeItem('zzzLiveImportEnabled'))
  await loadLiveImport()
  const { database, keepsGear, unmount } = await openPage((database) => {
    const empty = {
      ...initial.steps.at(-1)!.message,
      agents: [],
      discs: [],
      wengines: [],
    }
    const review = database.liveImport.preview(empty)
    if (typeof review === 'string') throw Error(review)
    expect(database.liveImport.apply(empty, review)).toBe('applied')
  })
  expect(database.canEditInventory()).toBe(false)
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Disc filters' }))
  })
  press(screen.getByRole('button', { name: 'Protected agents' }))
  expect(agentsOn()).toEqual(['Billy: off', 'Nicole: off'])
  toggle('Billy')
  protectSquad()
  expect(agentsOn()).toEqual(['Anby: on', 'Billy: on', 'Nicole: off'])
  toggle('Billy')
  expect(keepsGear()).toEqual(['Anby'])
  unmount()

  renderRoster(new ZzzDatabase(1, database.storage))
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Anby' }))
  expect(
    (
      await screen.findByRole<HTMLInputElement>(
        'switch',
        { name: 'Keep this Agent’s gear' },
        { timeout: 60000 }
      )
    ).checked
  ).toBe(true)
}, 120000)
