import { createTestDBStorage } from '@genshin-optimizer/common/database'
import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  getTeamFrame0,
  initialWengine,
  type OptConfig,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import { theme } from '@genshin-optimizer/zzz/theme'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import {
  openBuildsTab,
  renderOptimize,
  setupAnby,
  setupRemielle,
  targetTurboVolt,
} from './optimizeTestUtils'

afterEach(() => vi.unstubAllGlobals())

it('opens the target picker from the keyboard and returns to the saved target on Escape', async () => {
  const { database } = setupAnby({})
  targetTurboVolt(database)
  await renderOptimize(database)
  const trigger = screen.getByRole('button', { name: /^Target / })
  act(() => trigger.focus())
  const saved = trigger.textContent
  fireEvent.keyDown(trigger, { key: 'Enter' })
  const picker = await screen.findByRole('dialog', { name: /target/i })
  expect(trigger.getAttribute('aria-controls')).toBe(picker.id)
  expect(trigger.getAttribute('aria-expanded')).toBe('true')
  const search = within(picker).getByRole('combobox', {
    name: 'Search targets',
  })
  expect(document.activeElement).toBe(search)
  fireEvent.keyDown(search, { key: 'ArrowDown' })
  await act(async () => {
    fireEvent.keyDown(search, { key: 'Escape' })
  })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(trigger.getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(trigger)
  expect(trigger.textContent).toBe(saved)
  fireEvent.click(trigger)
  await screen.findByRole('dialog')
  // A click on a heading leaves no other control to receive focus.
  await act(async () => {
    fireEvent.click(screen.getByRole('heading', { name: 'Builds' }))
  })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(trigger)
}, 20000)

// Hit labels and order from char_Anby_gen.json, basic.BasicAttackTurboVolt.params.
it('searches by ability and saves the exact hit chosen with the arrow keys', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database)
  const trigger = screen.getByRole('button', {
    name: 'Select an optimization target',
  })
  fireEvent.keyDown(trigger, { key: 'Enter' })
  const search = await screen.findByRole('combobox', {
    name: 'Search targets',
  })
  fireEvent.change(search, { target: { value: 'turbo volt' } })
  const hits = within(screen.getByRole('listbox')).getAllByRole('option')
  expect(hits).toHaveLength(4)
  fireEvent.keyDown(search, { key: 'ArrowDown' })
  fireEvent.keyDown(search, { key: 'ArrowDown' })
  fireEvent.keyDown(search, { key: 'ArrowUp' })
  expect(search.getAttribute('aria-activedescendant')).toBe(hits[1].id)
  expect(hits[1].textContent).toContain('2nd-Hit')
  await act(async () => {
    fireEvent.keyDown(search, { key: 'Enter' })
  })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(trigger)
  expect(trigger.textContent).toMatch(/Turbo Volt.*2nd-Hit/)
  expect(getTeamFrame0(database.teams.get('Anby')!).ref).toMatchObject({
    sheet: 'Anby',
    name: 'BasicAttackTurboVolt_1',
    dim: 'standardDmg',
  })
}, 20000)

it('narrows hits by category and clears a search with no matches without changing the saved target', async () => {
  const { database } = setupAnby({})
  targetTurboVolt(database)
  await renderOptimize(database)
  const trigger = screen.getByRole('button', { name: /^Target / })
  fireEvent.click(trigger)
  const picker = within(await screen.findByRole('dialog'))
  const category = picker.getByRole('combobox', { name: 'Target category' })
  const dodge = within(category).getByRole<HTMLOptionElement>('option', {
    name: 'Dodge',
  })
  fireEvent.change(category, { target: { value: dodge.value } })
  const hits = within(picker.getByRole('listbox'))
  // char_Anby_gen.json, dodge.DashAttackTaserBlast and basic.BasicAttackTurboVolt.
  expect(hits.getByRole('option', { name: /Taser Blast/ })).toBeTruthy()
  expect(hits.queryByRole('option', { name: /Turbo Volt/ })).toBeNull()
  const search = picker.getByRole('combobox', { name: 'Search targets' })
  fireEvent.change(search, { target: { value: 'turbo' } })
  expect(picker.getByRole('status').textContent).toMatch(/no matching targets/i)
  expect(hits.queryAllByRole('option')).toHaveLength(0)
  fireEvent.keyDown(search, { key: 'Enter' })
  fireEvent.click(picker.getByRole('button', { name: 'Clear target search' }))
  expect(document.activeElement).toBe(search)
  expect(hits.getByRole('option', { name: /Taser Blast/ })).toBeTruthy()
  expect(hits.queryByRole('option', { name: /Turbo Volt/ })).toBeNull()
  fireEvent.keyDown(search, { key: 'Tab' })
  const mode = screen.getByRole('button', { name: /Hit mode/ })
  await act(async () => mode.focus())
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(mode)
  expect(trigger.textContent).toContain('Turbo Volt')
}, 20000)

it('links each Optimize dropdown to its own popup alongside the target picker', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database)
  const mode = screen.getByRole('button', { name: /Hit mode/ })
  const builds = screen.getByRole('button', { name: /^\d+ Builds?$/ })
  expect(mode.id).not.toBe(builds.id)
  fireEvent.click(mode)
  const menu = await screen.findByRole('menu', { name: /Hit mode/ })
  expect(mode.getAttribute('aria-controls')).toBe(menu.id)
  expect(builds.getAttribute('aria-controls')).not.toBe(menu.id)
  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Crit Hit' }))
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  fireEvent.click(builds)
  const counts = await screen.findByRole('menu', { name: /^\d+ Builds?$/ })
  expect(builds.getAttribute('aria-controls')).toBe(counts.id)
  expect(counts.id).not.toBe(menu.id)
}, 20000)

function sheetScore(label: string) {
  const section = screen
    .getByRole('heading', { name: /^Character Mechanics/ })
    .closest('section')!
  const row = within(section).getByText(label).closest('li')!
  return within(row).getByText(/^\d+(\.\d+)?$/).textContent!
}

// 3.4 wengine_OdeOfResurrectedWings_gen.json, phase 1.
it('can activate Ode after buildup in Optimize without changing the stored bonus', async () => {
  const { database, storage } = setupRemielle()
  database.teams.setTeammate('Remielle', null, 1)
  const view = await renderOptimize(database, false)
  const score = () =>
    Number(sheetScore('Luminize (Assist: Flower & Feather Dance)'))
  const off = score()
  expect(off).toBeGreaterThan(0)
  fireEvent.click(
    screen.getByRole('button', {
      name: /Ordinary Luminize buildup: Match impact/,
    })
  )
  fireEvent.click(
    screen.getByRole('menuitem', {
      name: /Ordinary Luminize buildup: Inactive/,
    })
  )
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  fireEvent.click(
    screen.getByRole('button', { name: /Refringe bonuses active at impact/ })
  )
  expect(score() / off).toBeCloseTo(1.2, 3)
  view.unmount()
  await renderOptimize(new ZzzDatabase(1, storage), false)
  expect(score() / off).toBeCloseTo(1.2, 3)
}, 20000)

it('ranks both sheet scores for Jane selected in Optimize and hides them when she leaves', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database, storage, atkDisc } = setupRemielle()
  const view = await renderOptimize(database, false)
  fireEvent.click(
    screen.getByRole('button', { name: 'Select an optimization target' })
  )
  const menu = within(await screen.findByRole('dialog'))
  const label = 'Luminize (Assist: Flower & Feather Dance)'
  const estimate = /Ordinary Luminize is an estimate/
  expect(menu.getByText('Ordinary Voidflare source')).toBeTruthy()
  expect(menu.queryByText(estimate)).toBeNull()
  expect(menu.queryByText(label)).toBeNull()
  const select = menu.getByRole('combobox', {
    name: 'Ordinary Voidflare source',
  })
  fireEvent.click(select)
  const jane = within(select).getByRole<HTMLOptionElement>('option', {
    name: 'Jane',
  })
  fireEvent.change(select, { target: { value: jane.value } })
  expect(menu.getByText('Jane · Physical')).toBeTruthy()
  expect(menu.getByText(estimate)).toBeTruthy()
  expect(
    menu.getAllByRole('option', { name: /Physical · Luminize/ })
  ).toHaveLength(4)
  fireEvent.click(menu.getByText(label))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  const low = sheetScore(label)
  expect(screen.getByText(estimate)).toBeTruthy()
  act(() => {
    database.discs.set(atkDisc, { location: 'Remielle' })
  })
  const high = sheetScore(label)
  expect(Number(high)).toBeGreaterThan(Number(low))
  await openBuildsTab(screen.getByRole('tab', { name: 'Optimize & Builds' }))
  expect(screen.getByRole('note').textContent).toMatch(estimate)
  const optimize = () =>
    screen.getByRole<HTMLButtonElement>('button', { name: /^optimize$/i })
  fireEvent.click(optimize())
  const first = await screen.findByText(/Build 1:/, {}, { timeout: 10000 })
  expect(within(first).getByText(high)).toBeTruthy()
  expect(within(screen.getByText(/Build 2:/)).getByText(low)).toBeTruthy()
  view.unmount()
  const reopened = new ZzzDatabase(1, storage)
  const [main, janeSlot, yanagiSlot] = reopened.teams.get('Remielle')!.teammates
  reopened.teams.set('Remielle', { teammates: [main, yanagiSlot, janeSlot] })
  await renderOptimize(reopened)
  expect(
    screen.getByRole('button', { name: /Target Physical · Luminize/ })
  ).toBeTruthy()
  expect(screen.getByText(/previous search/i)).toBeTruthy()
  expect(within(screen.getByText(/Build 1:/)).getByText(high)).toBeTruthy()
  act(() => {
    reopened.chars.set('Jane', { level: 50 })
  })
  expect(screen.getByRole('status').textContent).toMatch(
    /Jane.*different levels/
  )
  expect(screen.queryByText(estimate)).toBeNull()
  expect(screen.queryByText(/Build [12]:/)).toBeNull()
  act(() => {
    reopened.chars.set('Jane', { level: 60 })
  })
  expect(screen.getByText(/Build 1:/)).toBeTruthy()
  act(() => reopened.teams.setTeammate('Remielle', null, 1))
  expect(screen.getByRole('status').textContent).toMatch(
    /Jane.*no longer in the squad/
  )
  expect(optimize().disabled).toBe(true)
  expect(screen.queryByText(/Build [12]:/)).toBeNull()
  const replace = screen.getByRole('combobox', {
    name: 'Ordinary Voidflare source',
  })
  const auto = within(replace).getByRole<HTMLOptionElement>('option', {
    name: 'Automatic',
  })
  fireEvent.change(replace, { target: { value: auto.value } })
  expect(
    screen.getByRole('button', { name: /Target Electric · Luminize/ })
  ).toBeTruthy()
  expect(optimize().disabled).toBe(false)
}, 30000)

it('keeps mixed ordinary hits in Optimize across reload and blocks the cast when a selected source leaves', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database, storage } = setupRemielle()
  const view = await renderOptimize(database, false)
  fireEvent.click(
    screen.getByRole('button', { name: 'Select an optimization target' })
  )
  const menu = within(await screen.findByRole('dialog'))
  function choose(parent: HTMLElement, name: string, agent: string) {
    const select = within(parent).getByRole('combobox', { name })
    const option = within(select).getByRole<HTMLOptionElement>('option', {
      name: agent,
    })
    fireEvent.change(select, { target: { value: option.value } })
  }
  const popup = screen.getByRole('dialog')
  choose(popup, 'Voidflare 1', 'Jane')
  choose(popup, 'Voidflare 2', 'Yanagi')
  expect(menu.queryByRole('option', { name: / · Luminize/ })).toBeNull()
  choose(popup, 'Voidflare 3', 'Jane')
  const mixed = /Physical \+ Electric \+ Physical · Luminize/
  expect(menu.getAllByRole('option', { name: mixed })).toHaveLength(4)
  const label = 'Luminize (Ultimate: Dazzling Curtain Call)'
  fireEvent.click(menu.getByText(label))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  const score = sheetScore(label)
  expect(Number(score)).toBeGreaterThan(0)
  await openBuildsTab(screen.getByRole('tab', { name: 'Optimize & Builds' }))
  const optimize = () =>
    screen.getByRole<HTMLButtonElement>('button', { name: /^optimize$/i })
  fireEvent.click(optimize())
  const second = await screen.findByText(/Build 2:/, {}, { timeout: 10000 })
  expect(within(second).getByText(score)).toBeTruthy()
  view.unmount()

  const reopened = new ZzzDatabase(1, storage)
  const [main, jane, yanagi] = reopened.teams.get('Remielle')!.teammates
  reopened.teams.set('Remielle', { teammates: [main, yanagi, jane] })
  await renderOptimize(reopened)
  expect(screen.getByRole('button', { name: mixed })).toBeTruthy()
  expect(within(screen.getByText(/Build 2:/)).getByText(score)).toBeTruthy()
  act(() => reopened.teams.setTeammate('Remielle', null, 0))
  const warning = screen.getByRole('status')
  expect(warning.textContent).toMatch(
    /Voidflare 2.*Yanagi.*no longer in the squad/
  )
  expect(optimize().disabled).toBe(true)
  expect(screen.queryByText(/Build [12]:/)).toBeNull()
  choose(warning, 'Voidflare 2', 'Jane')
  expect(
    screen.getByRole('button', { name: /Target Physical · Luminize/ })
  ).toBeTruthy()
  expect(optimize().disabled).toBe(false)
}, 30000)

it('hides saved scores while a Luminize target is unavailable and restores the previous search when eligible', async () => {
  const database = new ZzzDatabase(1, createTestDBStorage('zzz'))
  const key = 'Remielle'
  database.dbMeta.set({ optCharKey: key })
  const character = database.chars.getOrCreate(key)
  database.chars.getOrCreate('Jane')
  database.teams.getOrCreate(key)
  database.teams.setTeammate(key, 'Jane', 0)
  const configId = database.optConfigs.new({})
  database.teams.setTeammateOptConfigId(key, key, configId)
  // v3.4 char_Remielle_gen.json, Naive Oath grants the entry store at M1.
  database.teams.setFrame0(key, {
    ref: { sheet: key, name: 'assist_specialLuminize_dmg', dim: 'derivedDmg' },
  })
  database.optConfigs.newOrSetGeneratedBuildList(configId, {
    buildDate: 1,
    builds: [{ value: 12345, discIds: character.equippedDiscs }],
  })
  await renderOptimize(database)
  expect(await screen.findByText(/saved target is unavailable/i)).toBeTruthy()
  expect(screen.queryByText(/Build 1:/)).toBeNull()
  act(() => {
    database.chars.set(key, { mindscape: 1 })
  })
  expect(await screen.findByText(/Build 1:/)).toBeTruthy()
  expect(screen.getByText(/previous search/i)).toBeTruthy()
}, 30000)

async function openOptimize(
  filters: Partial<OptConfig> = {},
  testTheme = theme
) {
  vi.stubGlobal('Worker', SolverWorker)
  const { database, configId } = setupAnby(filters)
  for (const slotKey of allDiscSlotKeys) {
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
      location: slotKey === '6' ? 'Billy' : '',
      lock: false,
      trash: false,
    })
  }
  database.wengines.new(initialWengine('DemaraBatteryMarkII'))
  await renderOptimize(database, true, testTheme)
  return { database, configId }
}

it('marks the first visible Setup section in reading order as intersections change', async () => {
  const visibility = new Map<Element, (visible: boolean) => void>()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(
        private callback: (
          entries: Partial<IntersectionObserverEntry>[]
        ) => void
      ) {}
      observe(target: Element) {
        visibility.set(target, (isIntersecting) =>
          this.callback([{ target, isIntersecting }])
        )
      }
      disconnect() {
        visibility.clear()
      }
    }
  )
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  const section = (name: string) =>
    screen.getByRole('heading', { name }).closest('section')!
  const current = () =>
    screen.getByRole('button', { current: 'location' }).textContent
  const bonuses = section('Bonus Stats')
  const enemy = section('Enemy Editor')
  act(() => {
    visibility.get(enemy)?.(true)
    visibility.get(bonuses)?.(true)
  })
  expect(current()).toBe('Bonus Stats')
  act(() => visibility.get(bonuses)?.(false))
  expect(current()).toBe('Enemy Editor')
  await openBuildsTab(screen.getByRole('tab', { name: 'Optimize & Builds' }))
  expect(visibility.size).toBe(0)
})

it('keeps Character Mechanics mounted when a wide viewport receives its first size measurement', async () => {
  vi.stubGlobal('innerWidth', 1920)
  const measured = new Map<Element, () => void>()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private callback: () => void) {}
      observe(target: Element) {
        measured.set(target, this.callback)
      }
      disconnect() {}
    }
  )
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  const mechanics = () =>
    screen.getByRole('heading', { name: 'Character Mechanics' })
  const heading = mechanics()
  const board = document.getElementById('opt-setup-board')!
  Object.defineProperty(board, 'clientWidth', { value: 1536 })
  act(() => measured.get(board)!())
  expect(mechanics()).toBe(heading)
})

function trackCards(renderCard: () => void): typeof theme {
  return {
    ...theme,
    components: {
      ...theme.components,
      MuiCardHeader: {
        styleOverrides: {
          root: ({ ownerState }) => {
            if (ownerState.avatar) renderCard()
            return {}
          },
        },
      },
    },
  }
}

it('keeps W-Engine cards stable when eligibility is unchanged and updates counts for newly eligible copies', async () => {
  const renderCard = vi.fn()
  const { database } = await openOptimize(
    { optWengine: true },
    trackCards(renderCard)
  )
  renderCard.mockClear()
  fireEvent.click(screen.getByRole('button', { name: 'W-Engine filters' }))
  await screen.findByText('Demara Battery Mark II', {}, { timeout: 20000 })
  expect(renderCard).toHaveBeenCalled()
  renderCard.mockClear()
  fireEvent.click(
    screen.getByRole('button', { name: 'Use equipped W-Engines' })
  )
  expect(renderCard).not.toHaveBeenCalled()
  act(() => {
    database.wengines.new(initialWengine('DemaraBatteryMarkII'))
  })
  expect(renderCard).toHaveBeenCalled()
  expect(
    screen.getByText('Demara Battery Mark II').closest('.MuiCardHeader-root')
      ?.textContent
  ).toContain('2')
}, 30000)

it('keeps disc cards stable for rainbow changes and applies the latest set selection', async () => {
  const renderCard = vi.fn()
  await openOptimize({}, trackCards(renderCard))
  renderCard.mockClear()
  fireEvent.click(screen.getByText('Disc Filter Config'))
  expect(renderCard).toHaveBeenCalled()
  renderCard.mockClear()
  fireEvent.click(screen.getByText('Allow rainbow builds'))
  expect(renderCard).not.toHaveBeenCalled()
  const [first, second] = screen.getAllByText('Allow 4p')
  fireEvent.click(first)
  expect(second.getAttribute('aria-pressed')).toBe('false')
  fireEvent.click(second)
  expect(first.getAttribute('aria-pressed')).toBe('true')
  expect(second.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(first)
  expect(first.getAttribute('aria-pressed')).toBe('false')
  fireEvent.click(screen.getByText('Reset 4p filter'))
  expect(first.getAttribute('aria-pressed')).toBe('true')
})

it('explains each missing input and enables Optimize when the last slot is filled', async () => {
  const { database, configId } = await openOptimize()
  const start = () =>
    screen.getByRole<HTMLButtonElement>('button', { name: /^optimize$/i })
  expect(start().disabled).toBe(true)
  expect(screen.getByRole('status').textContent).toMatch(
    /select an optimization target/i
  )
  act(() => targetTurboVolt(database))
  expect(screen.getByText(/equip a W-Engine/i)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Optimize W-Engine' }))
  expect(screen.getByText(/no eligible Drive Disc in slot 6/i)).toBeTruthy()
  expect(start().disabled).toBe(true)
  act(() => {
    database.optConfigs.set(configId, { useEquipped: true })
  })
  expect(start().disabled).toBe(false)
  expect(screen.queryByText(/no eligible Drive Disc/i)).toBeNull()
})

it('reports an empty set search only on Optimize and clears it when the filters change', async () => {
  const { database, configId } = await openOptimize({
    optWengine: true,
    useEquipped: true,
    setFilter4: ['ChaoticMetal'],
  })
  act(() => targetTurboVolt(database))
  const start = screen.getByRole<HTMLButtonElement>('button', {
    name: /^optimize$/i,
  })
  expect(start.disabled).toBe(false)
  expect(screen.queryByText(/no builds match/i)).toBeNull()
  fireEvent.click(start)
  expect(await screen.findByText(/no builds match/i)).toBeTruthy()
  expect(start.disabled).toBe(false)
  act(() => {
    database.optConfigs.set(configId, { setFilter4: ['AstralVoice'] })
  })
  expect(screen.queryByText(/no builds match/i)).toBeNull()
  expect(start.disabled).toBe(false)
})

it('keeps focus when committing a stat limit and distinguishes empty, current and previous results', async () => {
  const { database, configId } = await openOptimize({
    optWengine: true,
    useEquipped: true,
    statFilters: [
      {
        tag: { q: 'atk', qt: 'final' },
        value: 0,
        isMax: false,
        disabled: false,
      },
    ],
  })
  act(() => targetTurboVolt(database))
  const limit = screen.getByPlaceholderText('Stat Value')
  act(() => limit.focus())
  fireEvent.change(limit, { target: { value: '999999' } })
  fireEvent.keyDown(limit, { key: 'Enter' })
  expect(limit.matches(':focus')).toBe(true)

  const start = () =>
    fireEvent.click(screen.getByRole('button', { name: /^optimize$/i }))
  start()
  expect(
    await screen.findByText(/no builds match/i, {}, { timeout: 10000 })
  ).toBeTruthy()
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
    '100'
  )
  fireEvent.click(
    screen.getByRole('button', { name: 'Delete Stat Constraint' })
  )
  start()
  expect(
    await screen.findByText(/Build 1:/, {}, { timeout: 10000 })
  ).toBeTruthy()
  expect(screen.queryByText(/no builds match/i)).toBeNull()
  expect(screen.queryByText(/previous search/i)).toBeNull()
  expect(screen.getByRole('group', { name: 'Build 1' }).textContent).toMatch(
    /\+[\d.]+% vs equipped/
  )
  act(() => {
    database.optConfigs.set(configId, { slot6: ['atk_'] })
  })
  expect(screen.getByText(/previous search/i)).toBeTruthy()
  expect(screen.queryByText(/vs equipped/)).toBeNull()
  expect(screen.queryByRole('progressbar')).toBeNull()
}, 30000)
