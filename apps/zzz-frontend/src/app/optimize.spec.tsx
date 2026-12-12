import { createTestDBStorage } from '@genshin-optimizer/common/database'
import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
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
  const menu = within(await screen.findByRole('menu'))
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
    menu.getAllByRole('menuitem', { name: /Physical · Luminize/ })
  ).toHaveLength(4)
  fireEvent.click(menu.getByText(label))
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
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
  const menu = within(await screen.findByRole('menu'))
  function choose(parent: HTMLElement, name: string, agent: string) {
    const select = within(parent).getByRole('combobox', { name })
    const option = within(select).getByRole<HTMLOptionElement>('option', {
      name: agent,
    })
    fireEvent.change(select, { target: { value: option.value } })
  }
  const popup = screen.getByRole('menu')
  choose(popup, 'Voidflare 1', 'Jane')
  choose(popup, 'Voidflare 2', 'Yanagi')
  expect(menu.queryByRole('menuitem', { name: / · Luminize/ })).toBeNull()
  choose(popup, 'Voidflare 3', 'Jane')
  const mixed = /Physical \+ Electric \+ Physical · Luminize/
  expect(menu.getAllByRole('menuitem', { name: mixed })).toHaveLength(4)
  const label = 'Luminize (Ultimate: Dazzling Curtain Call)'
  fireEvent.click(menu.getByText(label))
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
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
  const { unmount } = await renderOptimize(database, true, testTheme)
  return { database, configId, unmount }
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

function openDiscFilters() {
  fireEvent.click(screen.getByRole('button', { name: /disc filter/i }))
}

it('keeps disc cards stable for rainbow changes', async () => {
  const renderCard = vi.fn()
  await openOptimize({}, trackCards(renderCard))
  renderCard.mockClear()
  openDiscFilters()
  expect(renderCard).toHaveBeenCalled()
  renderCard.mockClear()
  fireEvent.click(screen.getByText('Allow rainbow builds'))
  expect(renderCard).not.toHaveBeenCalled()
})

it('starts with any disc set and restricts only the chosen rule', async () => {
  await openOptimize()
  openDiscFilters()
  expect(screen.getByRole('heading', { name: 'Disc sets' })).toBeTruthy()
  expect(screen.getByText('2p · Any set')).toBeTruthy()
  expect(screen.getByText('4p · Any set')).toBeTruthy()
  const first = screen.getByRole('button', { name: 'Allow 4p Astral Voice' })
  const second = screen.getByRole('button', {
    name: 'Allow 4p Bloodwing Nocturne',
  })
  expect(first.getAttribute('aria-pressed')).toBe('false')
  expect(second.getAttribute('aria-pressed')).toBe('false')
  fireEvent.click(first)
  expect(screen.getByText('4p · Astral Voice')).toBeTruthy()
  expect(screen.getByText('2p · Any set')).toBeTruthy()
  expect(first.getAttribute('aria-pressed')).toBe('true')
  expect(second.getAttribute('aria-pressed')).toBe('false')
})

it('allows alternative disc sets and clears choices independently', async () => {
  await openOptimize()
  openDiscFilters()
  const first = screen.getByRole('button', { name: 'Allow 4p Astral Voice' })
  const second = screen.getByRole('button', {
    name: 'Allow 4p Bloodwing Nocturne',
  })
  const pair = screen.getByRole('button', {
    name: 'Allow 2p Bloodwing Nocturne',
  })
  fireEvent.click(pair)
  fireEvent.click(first)
  fireEvent.click(second)
  expect(
    screen.getByText('4p · Astral Voice or Bloodwing Nocturne')
  ).toBeTruthy()
  expect(first.getAttribute('aria-pressed')).toBe('true')
  expect(second.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(first)
  expect(screen.getByText('4p · Bloodwing Nocturne')).toBeTruthy()
  fireEvent.click(second)
  expect(screen.getByText('4p · Any set')).toBeTruthy()
  expect(pair.getAttribute('aria-pressed')).toBe('true')

  fireEvent.click(first)
  fireEvent.click(screen.getByRole('button', { name: 'Reset 2p' }))
  expect(screen.getByText('2p · Any set')).toBeTruthy()
  expect(first.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(pair)
  fireEvent.click(screen.getByRole('button', { name: 'Reset 4p' }))
  expect(screen.getByText('4p · Any set')).toBeTruthy()
  expect(first.getAttribute('aria-pressed')).toBe('false')
  expect(screen.getByText('2p · Bloodwing Nocturne')).toBeTruthy()
})

it('keeps a chosen disc set with no eligible discs visible in relevant sets', async () => {
  await openOptimize()
  openDiscFilters()
  const name = 'Allow 2p Branch & Blade Song'
  expect(screen.queryByRole('button', { name })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Show all sets' }))
  fireEvent.click(screen.getByRole('button', { name, pressed: false }))
  fireEvent.click(screen.getByRole('button', { name: 'Show relevant sets' }))
  expect(screen.getByText('2p · Branch & Blade Song')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name, pressed: true }))
  expect(screen.getByText('2p · Any set')).toBeTruthy()
  expect(screen.queryByRole('button', { name })).toBeNull()
}, 20000)

it('reopens saved disc set rules and searches only the allowed combinations', async () => {
  const { database, unmount } = await openOptimize({
    optWengine: true,
    useEquipped: true,
  })
  act(() => targetTurboVolt(database))
  const search = () => {
    fireEvent.keyDown(screen.getByRole('heading', { name: 'Disc sets' }), {
      key: 'Escape',
    })
    fireEvent.click(screen.getByRole('button', { name: /^optimize$/i }))
  }
  openDiscFilters()
  fireEvent.click(screen.getByRole('button', { name: 'Allow 4p Astral Voice' }))
  fireEvent.click(screen.getByRole('button', { name: 'Allow 2p Astral Voice' }))
  unmount()

  await renderOptimize(new ZzzDatabase(1, database.storage))
  openDiscFilters()
  expect(
    screen.getByRole('button', { name: 'Allow 4p Astral Voice', pressed: true })
  ).toBeTruthy()
  expect(
    screen.getByRole('button', { name: 'Allow 2p Astral Voice', pressed: true })
  ).toBeTruthy()
  search()
  expect(
    await screen.findByText(/no builds match/i, {}, { timeout: 10000 })
  ).toBeTruthy()

  // The only available layout has Astral Voice in slots 1–4 and Bloodwing in 5–6.
  openDiscFilters()
  fireEvent.click(
    screen.getByRole('button', { name: 'Allow 2p Bloodwing Nocturne' })
  )
  search()
  expect(
    await screen.findByText(/Build 1:/, {}, { timeout: 10000 })
  ).toBeTruthy()
}, 30000)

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
