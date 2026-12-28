import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { objKeyMap } from '@genshin-optimizer/common/util'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import {
  getTeamTarget,
  importZOOD,
  initialWengine,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import { getContrastRatio } from '@mui/material'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, onTestFinished, vi } from 'vitest'
import {
  openBuildsTab,
  openOptimize,
  renderOptimize,
  setupAnby,
  setupRemielle,
  targetTurboVolt,
  trackRenders,
} from './optimizeTestUtils'
import { stubPhone } from './stubPhone'

afterEach(() => vi.unstubAllGlobals())

it('clears both legacy and squad teammate toggles in one team update', async () => {
  const { database } = setupAnby({})
  const { teams } = database
  database.chars.getOrCreate('Sunna')
  teams.setTeammate('Anby', 'Sunna', 0)
  for (const dst of ['Anby', null] as const)
    teams.setConditional(
      'Anby',
      'Sunna',
      'angelicChordination',
      'Sunna',
      dst,
      1
    )
  await renderOptimize(database, false)
  const toggle = await screen.findByRole('button', {
    name: /Angelic Chord-ination/,
  })
  const changes: unknown[] = []
  teams.follow('Anby', () =>
    changes.push(teams.get('Anby')!.frames[0].conditionals)
  )
  fireEvent.click(toggle)
  expect(changes).toEqual([[]])
  fireEvent.click(screen.getByRole('button', { name: /Angelic Chord-ination/ }))
  expect(changes[1]).toEqual([
    {
      sheet: 'Sunna',
      condKey: 'angelicChordination',
      src: 'Sunna',
      dst: null,
      condValue: 1,
    },
  ])
})

it('edits Emberburst counts and damage, then resets only the panel in one update', async () => {
  const { database } = setupAnby({})
  const key = 'Sunbringer'
  database.chars.getOrCreate(key)
  database.teams.getOrCreate(key)
  database.dbMeta.set({ optCharKey: key })
  for (const name of ['maimInstances', 'teammateMaimDmg'])
    database.teams.setConditional(key, key, name, key, null, 1)
  database.teams.setConditional(key, 'enemy', 'isStunned', key, null, 1)
  database.teams.setConditional(key, key, 'eternalDay', key, null, 1)
  await renderOptimize(database, false)
  const panel = within(screen.getByRole('region', { name: 'Emberburst' }))
  const reset = await panel.findByRole<HTMLButtonElement>('button', {
    name: 'Reset',
  })
  const maim = within(panel.getByRole('region', { name: 'Maim' }))
  const count = maim.getByLabelText<HTMLInputElement>(
    "Sunbringer's Maim triggers"
  )
  const damage = maim.getByLabelText<HTMLInputElement>(
    'Maim DMG dealt by teammates'
  )
  const fewer = maim.getByRole<HTMLButtonElement>('button', {
    name: 'One use fewer',
    description: "Sunbringer's Maim triggers",
  })
  expect(fewer.tabIndex).toBe(-1)
  fireEvent.keyDown(count, { key: 'ArrowDown' })
  expect(count.value).toBe('0')
  expect(fewer.disabled).toBe(true)
  fireEvent.keyDown(count, { key: 'ArrowUp' })
  expect(count.value).toBe('1')
  fireEvent.click(maim.getByRole('button', { name: 'One more use' }))
  expect(count.value).toBe('2')
  fireEvent.click(fewer)
  expect(count.value).toBe('1')
  fireEvent.change(damage, { target: { value: '12.5' } })
  fireEvent.blur(damage)
  expect(database.teams.get(key)!.frames[0].conditionals).toContainEqual(
    expect.objectContaining({ condKey: 'teammateMaimDmg', condValue: 12.5 })
  )
  fireEvent.keyDown(damage, { key: 'ArrowUp' })
  expect(damage.value).toBe('12.5')
  const saved: string[][] = []
  database.teams.follow(key, () =>
    saved.push(
      database.teams.get(key)!.frames[0].conditionals.map((c) => c.condKey)
    )
  )
  fireEvent.click(reset)
  expect(saved).toEqual([['isStunned', 'eternalDay']])
  expect(reset.disabled).toBe(true)
  expect(count.value).toBe('0')
  expect(damage.value).toBe('0')
})

it('prioritizes the active Agent portrait on Setup', async () => {
  const { database } = setupAnby({})
  const { container } = await renderOptimize(database, false)
  const portrait = container.querySelector('img[fetchpriority="high"]')
  expect(portrait?.getAttribute('loading')).toBe('eager')
  expect(portrait?.getAttribute('src')).toContain('/Anby/circle.png')
})

it('groups Setup sections and Character Mechanics under consecutive heading levels', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  expect(screen.getByRole('heading', { level: 1, name: 'Setup' })).toBeTruthy()
  expect(
    screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
  ).toEqual([
    'Equip',
    'Conditionals',
    'Bonus Stats',
    'Teammates',
    'Enemy Editor',
    'Anomaly Conditionals',
    'Character Mechanics',
  ])
  expect(
    screen.getByRole('heading', { level: 3, name: 'Basic Attack' })
  ).toBeTruthy()
  expect(
    screen.getByRole('heading', { level: 4, name: 'Basic Attack: Turbo Volt' })
  ).toBeTruthy()
  for (const level of [5, 6]) {
    expect(
      screen.queryAllByRole('heading', { level }).map((h) => h.textContent)
    ).toEqual([])
  }
})

it('keeps equipped stats out of the heading list and nests equipment effects under Conditionals', async () => {
  const { database } = setupRemielle()
  await renderOptimize(database, false)
  expect(
    within(screen.getByRole('region', { name: 'Equip' })).getAllByRole(
      'heading'
    )
  ).toHaveLength(1)
  const effects = within(screen.getByRole('region', { name: 'Conditionals' }))
  expect(
    effects.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
  ).toContain('Ode of Resurrected Wings')
  expect(
    screen.queryAllByRole('heading', { level: 6 }).map((h) => h.textContent)
  ).toEqual([])
})

it('opens the selected empty Drive Disc slot and leaves the set summary informational', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  const equipment = within(screen.getByRole('region', { name: 'Equip' }))
  expect(equipment.getByText('No Active Sets')).toBeTruthy()
  expect(equipment.queryByRole('button', { name: /No Active Sets/ })).toBeNull()
  fireEvent.click(
    equipment.getByRole('button', { name: /Drive Disc slot 4.*Equip/ })
  )
  const dialog = await screen.findByRole('dialog', {
    name: 'Choose a Drive Disc for slot 4',
  })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('equips a W-Engine from the empty Setup tile', async () => {
  const { database } = setupAnby({})
  database.wengines.new(initialWengine('DemaraBatteryMarkII'))
  await renderOptimize(database, false)
  const equipment = within(screen.getByRole('region', { name: 'Equip' }))
  fireEvent.click(
    equipment.getByRole('button', { name: /No W-Engine equipped.*Equip/ })
  )
  const dialog = await screen.findByRole('dialog', { name: 'Swap W-Engine' })
  fireEvent.click(within(dialog).getByText('Demara Battery Mark II'))
  expect(
    await equipment.findByRole('img', { name: 'Demara Battery Mark II' })
  ).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('keeps focus and other builds usable while inspecting an unloaded W-Engine without equipping it', async () => {
  const { database, configId } = await openOptimize()
  const discIds = objKeyMap(
    allDiscSlotKeys,
    (slot) => database.discs.values.find((disc) => disc.slotKey === slot)!.id
  )
  act(() => {
    const wengineId = database.wengines.new(initialWengine('SteamOven'))
    database.optConfigs.newOrSetGeneratedBuildList(configId, {
      buildDate: 1,
      builds: [
        { value: 42, discIds, wengineId },
        { value: 41, discIds, wengineId: database.wengines.values[0].id },
      ],
    })
  })
  const assignments = () =>
    [...database.discs.values, ...database.wengines.values].map(
      ({ id, location }) => [id, location]
    )
  const before = assignments()
  const first = screen.getByRole('button', {
    name: 'Expand build 1',
    expanded: false,
  })
  const second = screen.getByRole('button', { name: 'Expand build 2' })
  act(() => first.focus())
  fireEvent.click(first)
  expect(
    screen.getByRole('button', { name: 'Collapse build 1', expanded: true })
  ).toBe(first)
  expect(document.activeElement).toBe(first)
  const details = screen.getByRole('region', { name: 'Build 1 details' })
  expect(within(details).getByRole('status').textContent).toMatch(/loading/i)
  expect(screen.getByRole('button', { name: 'Expand build 2' })).toBe(second)
  fireEvent.click(second)
  expect(
    screen.getByRole('button', { name: 'Collapse build 2', expanded: true })
  ).toBe(second)
  fireEvent.click(second)
  await within(details).findByRole('img', { name: 'Steam Oven' })
  expect(within(details).queryByRole('status')).toBeNull()
  expect(document.activeElement).toBe(first)
  expect(assignments()).toEqual(before)
  fireEvent.click(first)
  expect(screen.queryByRole('region', { name: 'Build 1 details' })).toBeNull()
  expect(
    screen.getByRole('button', { name: 'Expand build 1', expanded: false })
  ).toBe(first)
  expect(document.activeElement).toBe(first)
  expect(assignments()).toEqual(before)
})

function saveRemielleBuild({
  database,
  atkDisc,
}: ReturnType<typeof setupRemielle>) {
  const { equippedDiscs, equippedWengine } = database.chars.get('Remielle')!
  database.optConfigs.newOrSetGeneratedBuildList(database.optConfigs.keys[0], {
    buildDate: 1,
    builds: [
      {
        value: 42,
        discIds: { ...equippedDiscs, '1': atkDisc },
        wengineId: equippedWengine,
      },
    ],
  })
}

it('shows only changed stats alongside equipment before the full calculation sheet', async () => {
  const setup = setupRemielle()
  const { database } = setup
  database.teams.setTeammate('Remielle', null, 1)
  saveRemielleBuild(setup)
  await renderOptimize(database)
  fireEvent.click(screen.getByRole('button', { name: 'Expand build 1' }))
  const details = within(
    screen.getByRole('region', { name: 'Build 1 details' })
  )
  const changes = within(
    await details.findByRole('list', { name: 'Changed stats vs equipped' })
  )
  expect(changes.getByText('Final ATK')).toBeTruthy()
  expect(changes.getByText('Final DEF')).toBeTruthy()
  expect(changes.queryByText('Final HP')).toBeNull()
  expect(
    details.getAllByRole('img', { name: 'Disc Piece Image' })
  ).toHaveLength(allDiscSlotKeys.length)
  expect(details.queryByText('Stats')).toBeNull()
  const sheet = details.getByRole('button', {
    name: 'Full calculation sheet for build 1',
    expanded: false,
  })
  fireEvent.click(sheet)
  expect(sheet.getAttribute('aria-expanded')).toBe('true')
  expect(details.getByText('Stats')).toBeTruthy()
  expect(details.getByText('Final HP')).toBeTruthy()
  expect(
    details.getByText('Luminize (Assist: Flower & Feather Dance)')
  ).toBeTruthy()
  fireEvent.click(sheet)
  expect(details.queryByText('Stats')).toBeNull()
  expect(changes.getByText('Final ATK')).toBeTruthy()
})

it('resumes expanded stats with the active database’s gear and squad', async () => {
  const first = setupRemielle()
  saveRemielleBuild(first)
  const second = setupRemielle()
  saveRemielleBuild(second)
  second.database.teams.setTeammate('Remielle', null, 1)
  second.database.discs.set(second.atkDisc, { location: 'Remielle' })
  const view = await renderOptimize(first.database)
  fireEvent.click(screen.getByRole('button', { name: 'Expand build 1' }))
  const details = () =>
    within(screen.getByRole('region', { name: 'Build 1 details' }))
  const comparison = { name: 'Changed stats vs equipped' }
  const original = (await details().findByRole('list', comparison)).textContent
  expect(original).toMatch(/Final ATK.*→/)
  fireEvent.click(
    details().getByRole('button', { name: /Full calculation sheet/ })
  )
  const hit = 'Luminize (Assist: Flower & Feather Dance)'
  expect(details().queryByText(hit)).toBeNull()
  fireEvent.click(screen.getByRole('tab', { name: 'Setup' }))
  await screen.findByRole('tab', { name: 'Setup', selected: true })
  view.switchDatabase(second.database)
  await openBuildsTab(screen.getByRole('tab', { name: 'Optimize & Builds' }))
  expect(details().getByText('No stat changes vs equipped')).toBeTruthy()
  expect(details().getByText(hit)).toBeTruthy()
  view.switchDatabase(first.database)
  expect(details().getByRole('list', comparison).textContent).toBe(original)
  expect(details().queryByText(hit)).toBeNull()
})

it('keeps Optimize filters idle during character selection, target changes and hidden edits', async () => {
  const { database, configId } = setupAnby({})
  const filter = vi.fn()
  await renderOptimize(
    database,
    true,
    trackRenders(
      'MuiButton',
      filter,
      ({ children }) => children === 'Optimize W-Engine'
    )
  )
  expect(filter).toHaveBeenCalled()
  filter.mockClear()
  fireEvent.click(screen.getByRole('button', { name: 'Anby' }))
  const dialog = within(await screen.findByRole('dialog'))
  fireEvent.click(dialog.getByRole('button', { name: 'Close' }))
  expect(filter).not.toHaveBeenCalled()
  act(() => targetTurboVolt(database))
  expect(filter).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('tab', { name: 'Setup' }))
  filter.mockClear()
  act(() => {
    database.optConfigs.set(configId, { optWengine: true })
  })
  expect(filter).not.toHaveBeenCalled()
  await openBuildsTab(screen.getByRole('tab', { name: 'Optimize & Builds' }))
  expect(
    screen.getByRole('button', { name: 'Optimize W-Engine', pressed: true })
  ).toBeTruthy()
})

it('keeps the selected tab readable when switching from Setup to Builds', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  // The lightest command bar backdrop, with white behind its 96% tint.
  const selectedContrast = () =>
    getContrastRatio(
      getComputedStyle(screen.getByRole('tab', { selected: true })).color,
      'rgb(22, 25, 35)'
    )
  expect(selectedContrast()).toBeGreaterThanOrEqual(4.5)
  await openBuildsTab(screen.getByRole('tab', { name: 'Optimize & Builds' }))
  expect(selectedContrast()).toBeGreaterThanOrEqual(4.5)
})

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
  // An unrelated style mutation must not reset which sections intersect.
  await act(async () => {
    document.documentElement.style.setProperty('--test-color', 'blue')
  })
  act(() => visibility.get(enemy)?.(true))
  expect(current()).toBe('Bonus Stats')
  document.documentElement.style.removeProperty('--test-color')
  act(() => visibility.get(bonuses)?.(false))
  expect(current()).toBe('Enemy Editor')
  act(() => visibility.get(enemy)?.(false))
  expect(screen.queryByRole('button', { current: 'location' })).toBeNull()
  act(() => visibility.get(bonuses)?.(true))
  expect(current()).toBe('Bonus Stats')
  await openBuildsTab(screen.getByRole('tab', { name: 'Optimize & Builds' }))
  expect(visibility.size).toBe(0)
})

it('offers every Setup section in reading order on phones and moves focus to the chosen section', async () => {
  stubPhone()
  const { database } = setupAnby({})
  database.chars.getOrCreate('Sunbringer')
  database.teams.getOrCreate('Sunbringer')
  database.dbMeta.set({ optCharKey: 'Sunbringer' })
  await renderOptimize(database, false)
  const sections = screen.getAllByRole('heading', { level: 2 })
  const mechanics = screen.getByRole('region', { name: 'Character Mechanics' })
  const scroll = vi.fn()
  mechanics.scrollIntoView = scroll
  const nav = within(screen.getByRole('navigation', { name: 'Setup' }))
  fireEvent.click(nav.getByRole('button', { name: /Sections/ }))
  const menu = within(await screen.findByRole('menu', { name: 'Sections' }))
  expect(menu.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(
    sections.map((section) => section.textContent)
  )
  expect(menu.getByRole('menuitem', { name: 'Emberburst' })).toBeTruthy()
  expect(menu.getByRole('menuitem', { current: 'location' }).textContent).toBe(
    'Equip'
  )
  fireEvent.click(menu.getByRole('menuitem', { name: 'Character Mechanics' }))
  await waitFor(() => expect(mechanics.matches(':focus')).toBe(true))
  expect(screen.queryByRole('menu')).toBeNull()
  expect(scroll).toHaveBeenCalledWith(
    expect.objectContaining({ block: 'start' })
  )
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

it('names what a search assumes and opens the control of each part', async () => {
  const { database } = await openOptimize()
  const part = (name: string | RegExp) =>
    within(screen.getByRole('group', { name: 'Search assumes' })).getByRole(
      'button',
      { name }
    )
  fireEvent.click(part('Hit mode: Average'))
  expect(await screen.findByRole('menu', { name: /Hit mode/ })).toBeTruthy()
  fireEvent.click(screen.getByRole('menuitem', { name: 'Crit Hit' }))
  expect(part('Hit mode: Crit Hit')).toBeTruthy()
  expect(part('0 Setup conditionals on')).toBeTruthy()
  act(() => {
    database.teams.setConditionals('Anby', [
      {
        sheet: 'enemy',
        condKey: 'isStunned',
        src: 'Anby',
        dst: null,
        condValue: 1,
      },
    ])
  })
  await act(async () => {
    fireEvent.click(part('Enemy stunned'))
  })
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('region', { name: 'Enemy Editor' })
    )
  )
})

it('shows the value of the target on Setup and what the last edit did to it', async () => {
  const { database } = setupAnby({})
  targetTurboVolt(database)
  await renderOptimize(database, false)
  const tile = screen.getByRole('group', { name: 'Target with equipped gear' })
  expect(tile.textContent).toMatch(/Turbo Volt.*\d+(\.\d+)?DMG$/)
  const stun = (condValue: number) =>
    act(() => {
      database.teams.setConditionals('Anby', [
        {
          sheet: 'enemy',
          condKey: 'isStunned',
          src: 'Anby',
          dst: null,
          condValue,
        },
      ])
    })
  stun(1)
  expect(tile.textContent).toMatch(/DMG\+50(\.0)?% since the last change$/)
  stun(0)
  expect(tile.textContent).toMatch(/DMG-33\.3% since the last change$/)
  act(() => {
    database.teams.setTargetHit('Anby', {
      sheet: 'stat',
      name: 'atk',
      dim: 'final',
    })
  })
  expect(tile.textContent).toMatch(/ATK/)
  expect(tile.textContent).not.toMatch(/since the last change/)
})

it('adds and clears the attribute of a stat target without changing the target', async () => {
  const { database } = setupAnby({})
  const target = { sheet: 'stat', name: 'dmg_', dim: 'final' } as const
  database.teams.setTargetHit('Anby', target)
  await renderOptimize(database, false)
  const ref = () => getTeamTarget(database.teams.get('Anby')!).hits[0].ref
  const choose = (from: string, to: string) => {
    fireEvent.click(
      screen.getByRole('button', { name: `Hit 1 attribute: ${from}` })
    )
    fireEvent.click(screen.getByRole('menuitemradio', { name: to }))
  }
  choose('No attribute', 'Fire')
  expect(ref()).toEqual({ ...target, attribute: 'fire' })
  choose('Fire', 'No attribute')
  expect(ref()).toEqual(target)
})

it('updates damage when enemy DEF and stun settings change', async () => {
  const { database } = setupAnby({})
  targetTurboVolt(database)
  await renderOptimize(database, false)
  const enemy = within(screen.getByRole('region', { name: 'Enemy Editor' }))
  const tile = screen.getByRole('group', { name: 'Target with equipped gear' })
  const edit = (label: string, value: string) => {
    const field = enemy.getByLabelText<HTMLInputElement>(label)
    fireEvent.change(field, { target: { value } })
    fireEvent.blur(field)
  }
  // At a Level Factor of 794, that is a DEF Multiplier of 1/4, then 1/2.
  edit('Enemy DEF', '2382')
  edit('Enemy DEF', '794')
  expect(tile.textContent).toMatch(/DMG\+100(\.0)?% since the last change$/)
  fireEvent.click(enemy.getByRole('button', { name: /Enemy is Stunned/ }))
  expect(tile.textContent).toMatch(/DMG\+50(\.0)?% since the last change$/)
  edit('Enemy Stun DMG Multiplier', '300')
  expect(tile.textContent).toMatch(/DMG\+100(\.0)?% since the last change$/)
})

it.each([
  ['Daze RES', 'dazeRes_', 'dazeBuildup'],
  ['Anomaly Buildup RES', 'anomBuildupRes_', 'anomBuildup'],
] as const)(
  'sets the enemy’s %s per Attribute and keeps it',
  async (label, q, dim) => {
    const { database } = setupAnby({})
    database.teams.setTargetHit('Anby', {
      sheet: 'Anby',
      name: 'EXSpecialAttackLightningBolt_0',
      dim,
    })
    const view = await renderOptimize(database, false)
    const enemy = () =>
      within(screen.getByRole('region', { name: 'Enemy Editor' }))
    const addStat = () => {
      fireEvent.click(enemy().getByRole('button', { name: 'Add enemy stat' }))
      fireEvent.click(screen.getByRole('menuitem', { name: `Enemy ${label}%` }))
    }
    const chooseAttribute = (name: string) => {
      fireEvent.click(
        enemy().getByRole('button', {
          name: `Enemy ${label} attribute: No attribute`,
        })
      )
      fireEvent.click(screen.getByRole('menuitemradio', { name }))
    }
    const change = () =>
      screen
        .getByRole('group', { name: 'Target with equipped gear' })
        .textContent.match(/[+-][\d.]+%(?= since the last change$)/)?.[0]
    addStat()
    // Lightning Bolt is Electric, so Fire RES leaves it alone.
    chooseAttribute('Fire')
    const fireField = () =>
      enemy().getByLabelText<HTMLInputElement>(`Fire ${label}%`)
    fireEvent.change(fireField(), { target: { value: '20' } })
    fireEvent.blur(fireField())
    expect(change()).toBeUndefined()
    fireEvent.click(enemy().getByRole('button', { name: 'Remove Fire RES' }))
    addStat()
    chooseAttribute('Electric')
    const electricField = () =>
      enemy().getByLabelText<HTMLInputElement>(`Electric ${label}%`)
    fireEvent.change(electricField(), { target: { value: '20' } })
    fireEvent.blur(electricField())
    expect(change()).toMatch(/^-20(\.0)?%$/)
    const rows = [{ tag: { q, attribute: 'electric' }, value: 20 }]
    view.unmount()

    const reopened = new ZzzDatabase(1, database.storage)
    expect(
      getTeamTarget(reopened.teams.get('Anby')!).settings.enemyStats
    ).toEqual(rows)
    const uploaded = new ZzzDatabase(1, createTestSandboxStorage())
    importZOOD(
      uploaded,
      JSON.parse(JSON.stringify(reopened.exportZOOD())),
      true,
      true
    )
    expect(
      getTeamTarget(uploaded.teams.get('Anby')!).settings.enemyStats
    ).toEqual(rows)
    await renderOptimize(reopened, false)
    expect(electricField().value).toBe('20')
    fireEvent.click(
      enemy().getByRole('button', { name: 'Remove Electric RES' })
    )
    addStat()
    const allAttrField =
      enemy().getByPlaceholderText<HTMLInputElement>('Stat Value')
    fireEvent.change(allAttrField, { target: { value: '20' } })
    fireEvent.blur(allAttrField)
    expect(
      getTeamTarget(reopened.teams.get('Anby')!).settings.enemyStats
    ).toEqual([{ tag: { q }, value: 20 }])
  }
)

it('adds no Agent to the roster of an outdated tab, which refuses the teammate too', async () => {
  // A tab stays outdated until a reload, so give this one its own modules.
  vi.resetModules()
  const tab = await import('./optimizeTestUtils.js')
  const { database } = tab.setupAnby({})
  await tab.renderOptimize(database, false)
  onTestFinished(() => localStorage.clear())
  localStorage.setItem('zzz_db_ver', '10')
  fireEvent.click(screen.getByRole('button', { name: 'Add First Teammate' }))
  const dialog = await screen.findByRole('dialog')
  fireEvent.click(await within(dialog).findByText('Nicole'))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(database.isCurrent()).toBe(false)
  expect(database.teams.get('Anby')?.teammates).toHaveLength(1)
  expect(database.chars.keys).toEqual(['Anby'])
})
