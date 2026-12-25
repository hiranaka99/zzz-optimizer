import {
  createTestDBStorage,
  createTestSandboxStorage,
} from '@genshin-optimizer/common/database'
import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  allSpecialtyKeys,
  type CharacterKey,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  defaultOptConfig,
  getTeamTarget,
  initialWengine,
  type OptConfig,
  ZzzDatabase,
  importZOOD,
} from '@genshin-optimizer/zzz/db'
import { getRecommendedDiscs } from '@genshin-optimizer/zzz/stats/recommended-discs'
import { theme } from '@genshin-optimizer/zzz/theme'
import { getContrastRatio } from '@mui/material'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import {
  currentStatus,
  openBuildsTab,
  renderOptimize,
  setupAnby,
  setupRemielle,
  targetTurboVolt,
  trackCards,
} from './optimizeTestUtils'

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
}, 20000)

it('resets all Emberburst inputs in one team update and keeps unrelated settings', async () => {
  const { database } = setupAnby({})
  const key = 'Sunbringer'
  database.chars.getOrCreate(key)
  database.teams.getOrCreate(key)
  database.dbMeta.set({ optCharKey: key })
  for (const name of ['maimInstances', 'teammateMaimDmg'])
    database.teams.setConditional(key, key, name, key, null, 1)
  database.teams.setConditional(key, 'enemy', 'isStunned', key, null, 1)
  await renderOptimize(database, false)
  const panel = within(screen.getByRole('region', { name: 'Emberburst' }))
  const reset = await panel.findByRole<HTMLButtonElement>('button', {
    name: 'Reset',
  })
  const saved: string[][] = []
  database.teams.follow(key, () =>
    saved.push(
      database.teams.get(key)!.frames[0].conditionals.map((c) => c.condKey)
    )
  )
  fireEvent.click(reset)
  expect(saved).toEqual([['isStunned']])
  expect(reset.disabled).toBe(true)
}, 20000)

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
  const trigger = screen.getByRole('button', { name: /^Recommended / })
  fireEvent.keyDown(trigger, { key: 'Enter' })
  const search = await screen.findByRole('combobox', {
    name: 'Search targets',
  })
  fireEvent.change(search, { target: { value: 'turbo volt' } })
  const hits = within(screen.getByRole('listbox')).getAllByRole('option', {
    hidden: true,
  })
  expect(hits).toHaveLength(4)
  const scroll = vi.fn()
  hits[3].scrollIntoView = scroll
  fireEvent.keyDown(search, { key: 'End' })
  expect(search.getAttribute('aria-activedescendant')).toBe(hits[3].id)
  await waitFor(() => expect(scroll).toHaveBeenCalledWith({ block: 'nearest' }))
  fireEvent.keyDown(search, { key: 'Home' })
  expect(search.getAttribute('aria-activedescendant')).toBe(hits[0].id)
  expect(document.activeElement).toBe(search)
  fireEvent.keyDown(search, { key: 'ArrowDown' })
  expect(search.getAttribute('aria-activedescendant')).toBe(hits[1].id)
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
  expect(getTeamTarget(database.teams.get('Anby')!).hits[0].ref).toMatchObject({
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
  fireEvent.change(category, { target: { value: '' } })
  expect(hits.getAllByRole('option', { name: /Turbo Volt/ })).toHaveLength(4)
  fireEvent.change(category, { target: { value: dodge.value } })
  expect(hits.queryAllByRole('option')).toHaveLength(0)
  fireEvent.click(picker.getByRole('button', { name: 'Clear target search' }))
  expect(document.activeElement).toBe(search)
  expect(hits.getByRole('option', { name: /Taser Blast/ })).toBeTruthy()
  expect(hits.queryByRole('option', { name: /Turbo Volt/ })).toBeNull()
  fireEvent.keyDown(search, { key: 'Tab' })
  const mode = hitModeMenu()
  await act(async () => mode.focus())
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(mode)
  expect(trigger.textContent).toContain('Turbo Volt')
}, 20000)

/** The search panel names the hit mode too, on a button that opens this menu. */
const hitModeMenu = () =>
  screen.getByRole('button', { name: /Hit mode/, expanded: false })

it('links each Optimize dropdown to its own popup alongside the target picker', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database)
  const mode = hitModeMenu()
  const builds = screen.getByRole('combobox', { name: 'Build limit' })
  expect(mode.id).not.toBe(builds.id)
  fireEvent.click(mode)
  const menu = await screen.findByRole('menu', { name: /Hit mode/ })
  expect(mode.getAttribute('aria-controls')).toBe(menu.id)
  expect(builds.getAttribute('aria-controls')).not.toBe(menu.id)
  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Crit Hit' }))
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  fireEvent.mouseDown(builds)
  const counts = await screen.findByRole('listbox', { name: 'Build limit' })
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
  fireEvent.click(screen.getByRole('button', { name: /^Recommended / }))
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
  expect(currentStatus().textContent).toMatch(/Jane.*different levels/)
  // The hidden Setup sheet holds its last visible values until reactivated.
  expect(screen.queryByRole('note')).toBeNull()
  fireEvent.click(screen.getByRole('tab', { name: 'Setup' }))
  expect(screen.queryByRole('note')).toBeNull()
  await openBuildsTab(screen.getByRole('tab', { name: 'Optimize & Builds' }))
  expect(screen.queryByText(/Build [12]:/)).toBeNull()
  act(() => {
    reopened.chars.set('Jane', { level: 60 })
  })
  expect(screen.getByText(/Build 1:/)).toBeTruthy()
  act(() => reopened.teams.setTeammate('Remielle', null, 1))
  expect(currentStatus().textContent).toMatch(/Jane.*no longer in the squad/)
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
  const restored = screen.getByRole('group', { name: 'Build 1' })
  expect(screen.getByText(/previous search/i).textContent).toContain(
    `Physical · ${label}`
  )
  expect(restored.textContent).not.toMatch(/Electric|vs equipped/)
  expect(optimize().disabled).toBe(false)
}, 30000)

it('keeps mixed ordinary hits in Optimize across reload and blocks the cast when a selected source leaves', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database, storage } = setupRemielle()
  const view = await renderOptimize(database, false)
  fireEvent.click(screen.getByRole('button', { name: /^Recommended / }))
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
  const warning = currentStatus()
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
  database.teams.setTargetHit(key, {
    sheet: key,
    name: 'assist_specialLuminize_dmg',
    dim: 'derivedDmg',
  })
  database.optConfigs.newOrSetGeneratedBuildList(configId, {
    buildDate: 1,
    builds: [{ value: 12345, discIds: character.equippedDiscs }],
  })
  await renderOptimize(database)
  expect(await screen.findByText(/target is unavailable/i)).toBeTruthy()
  expect(screen.queryByText(/Build 1:/)).toBeNull()
  act(() => {
    database.chars.set(key, { mindscape: 1 })
  })
  expect(await screen.findByText(/Build 1:/)).toBeTruthy()
  expect(screen.getByText(/previous search/i)).toBeTruthy()
  const row = screen.getByRole('group', { name: 'Build 1' })
  expect(row.textContent).toContain('Unknown metric 12345')
  expect(screen.getByText(/previous search: Unknown target/)).toBeTruthy()
  expect(row.textContent).not.toMatch(/Luminize|DMG|vs equipped/)
}, 30000)

it('keeps saved scores but rejects invalid historical targets and run times on reload', async () => {
  const { database, configId } = setupAnby({})
  targetTurboVolt(database)
  database.optConfigs.newOrSetGeneratedBuildList(configId, {
    buildDate: 1,
    builds: [{ value: 42, discIds: database.chars.get('Anby')!.equippedDiscs }],
  })
  const [[id, list]] = database.generatedBuildList.entries
  database.storage.set(id, {
    ...list,
    target: { sheet: 'Anby', name: 'notInCatalog', dim: 'standardDmg' },
    targetLabel: 'Unverified hit',
    buildDate: 9e15,
  })
  const reopened = new ZzzDatabase(1, database.storage)
  await renderOptimize(reopened)
  expect(reopened.generatedBuildList.get(id)?.target).toBeUndefined()
  expect(reopened.generatedBuildList.get(id)?.targetLabel).toBeUndefined()
  const row = screen.getByRole('group', { name: 'Build 1' })
  expect(row.textContent).toContain('Unknown metric 42')
  expect(
    screen.getByText(
      /previous search: Unknown target · Unknown metric · Unknown run time/
    )
  ).toBeTruthy()
  expect(row.textContent).not.toMatch(
    /Turbo Volt|DMG|Unverified hit|vs equipped/
  )
  expect(screen.queryByRole('button', { name: 'Review build 1' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Back to search' })).toBeTruthy()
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
  const view = await renderOptimize(database, true, testTheme)
  return { database, configId, view }
}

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
}, 30000)

it('shows only changed stats alongside equipment before the full calculation sheet', async () => {
  const { database, atkDisc } = setupRemielle()
  database.teams.setTeammate('Remielle', null, 1)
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
}, 30000)

it('resumes expanded stats with the active database’s gear and squad', async () => {
  function savedBuild() {
    const { database, atkDisc } = setupRemielle()
    const { equippedDiscs, equippedWengine } = database.chars.get('Remielle')!
    database.optConfigs.newOrSetGeneratedBuildList(
      database.optConfigs.keys[0],
      {
        buildDate: 1,
        builds: [
          {
            value: 42,
            discIds: { ...equippedDiscs, '1': atkDisc },
            wengineId: equippedWengine,
          },
        ],
      }
    )
    return { database, atkDisc }
  }
  const first = savedBuild()
  const second = savedBuild()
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
}, 30000)

it('announces the Aftershock selection when toggling a damage target', async () => {
  const { database } = setupAnby({})
  database.teams.setTargetHit('Anby', {
    sheet: 'Anby',
    name: 'standardDmgInst',
    dim: 'standardDmg',
  })
  await renderOptimize(database, false)
  const aftershock = (pressed: boolean) =>
    screen.getByRole('button', { name: 'Aftershock', pressed })
  fireEvent.click(aftershock(false))
  fireEvent.click(aftershock(true))
  expect(aftershock(false)).toBeTruthy()
})

it('keeps Optimize filters idle during character selection, target changes and hidden edits', async () => {
  const { database, configId } = setupAnby({})
  const filter = vi.fn()
  await renderOptimize(database, true, {
    ...theme,
    components: {
      ...theme.components,
      MuiButton: {
        styleOverrides: {
          root: ({ ownerState }) => {
            if (ownerState.children === 'Optimize W-Engine') filter()
            return {}
          },
        },
      },
    },
  })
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
}, 20000)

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
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width'),
    addEventListener() {},
    removeEventListener() {},
  }))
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

it.each(['Disc filters', 'W-Engine filters and conditionals'])(
  'moves focus into %s and restores it on Close and Escape',
  async (name) => {
    await openOptimize({ optWengine: true })
    const opener = screen.getByRole('button', { name })
    await act(async () => opener.focus())
    for (const dismiss of ['Close', 'Escape']) {
      fireEvent.click(opener)
      const dialog = screen.getByRole('dialog', { name })
      expect(within(dialog).getByRole('heading', { name })).toBeTruthy()
      const close = within(dialog).getByRole('button', { name: 'Close' })
      expect(document.activeElement).toBe(close)
      await act(async () => {
        if (dismiss === 'Close') fireEvent.click(close)
        else fireEvent.keyDown(close, { key: 'Escape' })
      })
      expect(screen.queryByRole('dialog', { name })).toBeNull()
      expect(document.activeElement).toBe(opener)
    }
  },
  30000
)

it('distinguishes main stats by slot and keeps disc choices after dismissal', async () => {
  await openOptimize()
  const opener = screen.getByRole('button', {
    name: 'Disc filters',
  })
  expect(screen.getByText('Disc 6').textContent).toBe('Disc 6 0')
  fireEvent.click(opener)
  for (const name of ['Minimum disc level', 'Maximum disc level']) {
    expect(screen.getByRole('spinbutton', { name })).toBeTruthy()
    expect(screen.getByRole('slider', { name })).toBeTruthy()
  }
  const choice = (name: string, pressed: boolean) =>
    screen.getByRole('button', { name, pressed })
  expect(choice('Slot 4 main stat HP%', true)).toBeTruthy()
  fireEvent.click(choice('Slot 4 main stat HP%', true))
  expect(choice('Slot 4 main stat HP%', false)).toBeTruthy()
  expect(choice('Slot 4 main stat ATK% Recommended', true)).toBeTruthy()
  expect(choice('Slot 5 main stat HP%', true)).toBeTruthy()
  const slot4 = within(screen.getByRole('group', { name: 'Slot 4 main stat' }))
  const allowed = () =>
    slot4.getAllByRole('button', { pressed: true }).map((b) => b.textContent)
  fireEvent.click(slot4.getByRole('button', { name: 'All' }))
  expect(allowed()).toHaveLength(6)
  fireEvent.click(slot4.getByRole('button', { name: 'Only…' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'ATK%' }))
  expect(allowed()).toEqual([expect.stringContaining('ATK%')])
  fireEvent.click(choice('Use equipped discs', false))
  fireEvent.click(choice('Allow rainbow builds', false))
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(screen.getByText('Disc 4').textContent).toBe('Disc 4 0')
  expect(screen.getByText('Disc 6').textContent).toBe('Disc 6 1')
  fireEvent.click(opener)
  expect(choice('Use equipped discs', true)).toBeTruthy()
  expect(choice('Allow rainbow builds', true)).toBeTruthy()
  expect(choice('Slot 4 main stat HP%', false)).toBeTruthy()
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  })
}, 30000)

it('enables W-Engine filters with optimization and preserves the selected options', async () => {
  await openOptimize()
  const optimize = screen.getByRole('button', {
    name: 'Optimize W-Engine',
    pressed: false,
  })
  const opener = () =>
    screen.queryByRole('button', { name: 'W-Engine filters and conditionals' })
  expect(opener()).toBeNull()
  expect(screen.getByText(/uses the equipped W-Engine/i)).toBeTruthy()
  fireEvent.click(optimize)
  expect(optimize.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(opener()!)
  const equipped = await screen.findByRole(
    'button',
    { name: 'Use equipped W-Engines', pressed: false },
    { timeout: 20000 }
  )
  for (const name of ['Minimum W-Engine level', 'Maximum W-Engine level']) {
    expect(screen.getByRole('spinbutton', { name })).toBeTruthy()
    expect(screen.getByRole('slider', { name })).toBeTruthy()
  }
  expect(
    screen.getByRole('button', { name: /^Stun,/, pressed: true })
  ).toBeTruthy()
  fireEvent.click(equipped)
  expect(equipped.getAttribute('aria-pressed')).toBe('true')
  const attack = screen.getByRole('button', {
    name: /^Attack,/,
    pressed: false,
  })
  act(() => attack.focus())
  fireEvent.click(attack)
  expect(screen.getByRole('button', { name: /^Attack,/, pressed: true })).toBe(
    document.activeElement
  )
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  fireEvent.click(optimize)
  expect(opener()).toBeNull()
  fireEvent.click(optimize)
  fireEvent.click(opener()!)
  expect(
    await screen.findByRole('button', {
      name: 'Use equipped W-Engines',
      pressed: true,
    })
  ).toBeTruthy()
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  })
}, 30000)

it('shows owned and conditional-active W-Engines until all sheets are requested', async () => {
  const { database } = setupAnby({ optWengine: true })
  database.wengines.new(initialWengine('DemaraBatteryMarkII'))
  // SteamOven.ts registers the stacks conditional even for a preview.
  database.teams.setConditional('Anby', 'SteamOven', 'stacks', 'Anby', null, 1)
  await renderOptimize(database)
  fireEvent.click(
    screen.getByRole('button', {
      name: /^W-Engine filters and conditionals.*1/,
    })
  )
  const modal = within(await screen.findByRole('dialog'))
  await modal.findByText('Demara Battery Mark II', {}, { timeout: 20000 })
  expect(modal.getByText('Steam Oven')).toBeTruthy()
  expect(modal.queryByText('Hellfire Gears')).toBeNull()
  fireEvent.click(modal.getByRole('button', { name: 'Show all W-Engines' }))
  await modal.findByText('Hellfire Gears', {}, { timeout: 20000 })
  fireEvent.click(
    modal.getByRole('button', { name: 'Show relevant W-Engines' })
  )
  expect(modal.queryByText('Hellfire Gears')).toBeNull()
  expect(modal.getByText('Steam Oven')).toBeTruthy()
}, 30000)

it('keeps W-Engine cards stable when eligibility is unchanged and updates counts for newly eligible copies', async () => {
  const renderCard = vi.fn()
  const { database } = await openOptimize(
    { optWengine: true },
    trackCards(renderCard)
  )
  renderCard.mockClear()
  fireEvent.click(
    screen.getByRole('button', { name: 'W-Engine filters and conditionals' })
  )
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

async function openDiscFilters() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Disc filters' }))
  })
}

it('finds disc sets by name, also those without eligible discs', async () => {
  await openOptimize()
  await openDiscFilters()
  const row = () => screen.getAllByRole('listitem').map((r) => r.textContent)
  expect(row().some((text) => text?.includes('Branch & Blade'))).toBe(false)
  const search = screen.getByRole('searchbox', { name: 'Find a set' })
  fireEvent.change(search, { target: { value: 'branch' } })
  expect(row()).toEqual([expect.stringMatching(/^Branch & Blade Song0 discs/)])
  fireEvent.change(search, { target: { value: 'no such set' } })
  expect(screen.getByText('No set matches this name.')).toBeTruthy()
  fireEvent.change(search, { target: { value: '' } })
  expect(
    row().find((text) => text?.startsWith('Bloodwing Nocturne'))
  ).toContain('none in slot')
})

it('sets the disc conditionals apart from the filters, renders only the changed card and turns all off', async () => {
  const renderCard = vi.fn()
  const { database } = await openOptimize(
    { levelLow: 0, useEquipped: true },
    trackCards(renderCard)
  )
  const opener = screen.getByRole('button', { name: 'Set conditionals' })
  const assumed = () =>
    screen.getByRole('button', { name: /disc conditionals? on$/ })
  await act(async () => {
    fireEvent.click(opener)
  })
  const dialog = within(
    screen.getByRole('dialog', { name: 'Set conditionals' })
  )
  fireEvent.click(dialog.getByRole('button', { name: 'Show all sets' }))
  const off = dialog.getAllByRole('button', { pressed: false })
  renderCard.mockClear()
  await act(async () => {
    fireEvent.click(off[0])
  })
  expect(renderCard).not.toHaveBeenCalled()
  expect(database.teams.get('Anby')?.frames[0].conditionals).toHaveLength(1)
  const allOff = dialog.getByRole('button', { name: 'Turn all off' })
  await act(async () => {
    allOff.focus()
    fireEvent.click(allOff)
  })
  expect(database.teams.get('Anby')?.frames[0].conditionals).toEqual([])
  expect(document.activeElement?.textContent).toMatch(/^Every build with/)
  await act(async () => {
    fireEvent.click(dialog.getByRole('button', { name: 'Close' }))
  })
  act(() => {
    database.teams.setConditionals('Anby', [
      {
        sheet: 'KingOfTheSummit',
        condKey: 'launchExSpecialOrChain',
        src: 'Anby',
        dst: null,
        condValue: 1,
      },
    ])
  })
  expect(assumed().textContent).toBe('1 disc conditional on')
  expect(opener.textContent).toBe('Set conditionals · 1 conditional on')
}, 30000)

it('names what a search assumes and opens the control of each part', async () => {
  Element.prototype.scrollIntoView ??= () => {}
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
}, 30000)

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

it('offers only enemy fields that change the damage', async () => {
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
  expect(enemy.queryByLabelText(/Lvl|Level/)).toBeNull()
  // At a Level Factor of 794, that is a DEF Multiplier of 1/4, then 1/2.
  edit('Enemy DEF', '2382')
  edit('Enemy DEF', '794')
  expect(tile.textContent).toMatch(/DMG\+100(\.0)?% since the last change$/)
  fireEvent.click(enemy.getByRole('button', { name: /Enemy is Stunned/ }))
  expect(tile.textContent).toMatch(/DMG\+50(\.0)?% since the last change$/)
  edit('Enemy Stun DMG Multiplier', '300')
  expect(tile.textContent).toMatch(/DMG\+100(\.0)?% since the last change$/)
}, 20000)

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
    const choose = (button: string | RegExp, item: string | RegExp) => {
      fireEvent.click(enemy().getByRole('button', { name: button }))
      fireEvent.click(screen.getByRole('menuitem', { name: item }))
    }
    const change = () =>
      screen
        .getByRole('group', { name: 'Target with equipped gear' })
        .textContent?.match(/[+-][\d.]+%(?= since the last change$)/)?.[0]
    choose('Add enemy stat', `Enemy ${label}%`)
    // Lightning Bolt is Electric, so Fire RES leaves it alone.
    choose('No Attribute', 'Fire')
    const fireField = () =>
      enemy().getByLabelText<HTMLInputElement>(`Fire ${label}%`)
    fireEvent.change(fireField(), { target: { value: '20' } })
    fireEvent.blur(fireField())
    expect(change()).toBeUndefined()
    fireEvent.click(enemy().getByRole('button', { name: 'Remove Fire RES' }))
    choose('Add enemy stat', `Enemy ${label}%`)
    choose('No Attribute', 'Electric')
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
    choose('Add enemy stat', `Enemy ${label}%`)
    const allAttrField =
      enemy().getByPlaceholderText<HTMLInputElement>('Stat Value')
    fireEvent.change(allAttrField, { target: { value: '20' } })
    fireEvent.blur(allAttrField)
    expect(
      getTeamTarget(reopened.teams.get('Anby')!).settings.enemyStats
    ).toEqual([{ tag: { q }, value: 20 }])
  },
  30000
)

// Squads had an enemy level that no formula read (#728).
it('shows the same value for older squads with different enemy levels', async () => {
  const values: (string | null)[] = []
  for (const enemyLvl of [60, 80]) {
    const { database } = setupAnby({})
    targetTurboVolt(database)
    const { storage } = database
    storage.set('zzz_team_Anby', {
      ...database.teams.get('Anby'),
      enemyDef: 800,
      enemyLvl,
    })
    const reopened = new ZzzDatabase(1, storage)
    const { unmount } = await renderOptimize(reopened, false)
    expect(screen.getByLabelText<HTMLInputElement>('Enemy DEF').value).toBe(
      '800'
    )
    values.push(
      screen.getByRole('group', { name: 'Target with equipped gear' })
        .textContent
    )
    unmount()
  }
  expect(values[0]).toMatch(/Turbo Volt.*\d+(\.\d+)?DMG$/)
  expect(values[1]).toBe(values[0])
}, 30000)

it('warns before a search without set rules gets huge, and offers the 4p + 2p layout', async () => {
  const { database, configId } = await openOptimize({ levelLow: 0 })
  const add = (count: number) => {
    for (const slotKey of allDiscSlotKeys)
      for (let i = 0; i < count; i++)
        database.discs.new({
          slotKey,
          setKey: 'AstralVoice',
          rarity: 'S',
          level: 15,
          mainStatKey: discSlotToMainStatKeys[slotKey][0],
          // No slot has PEN as its main stat, which would make the disc invalid.
          substats: [{ key: 'pen', upgrades: 1 }],
          location: '',
          lock: false,
          trash: false,
        })
  }
  const warning = () => screen.queryByText(/combinations, because rainbow/)
  act(() => {
    database.optConfigs.set(configId, { allowRainbow: true, optWengine: true })
  })
  expect(warning()).toBeNull()
  act(() => add(110))
  expect(warning()).toBeTruthy()
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Search 4p + 2p only' }))
  })
  expect(database.optConfigs.get(configId)?.allowRainbow).toBe(false)
  expect(warning()).toBeNull()
  expect(document.activeElement).toBe(
    screen.getByRole('region', { name: 'Search controls' })
  )
}, 30000)

it('starts a new Agent on the discs the game recommends, and marks them even when not allowed', async () => {
  const { database, configId } = setupAnby({})
  database.optConfigs.remove(configId)
  database.teams.set('Anby', (team) => ({
    teammates: team.teammates.map((t) => ({ ...t, optConfigId: undefined })),
  }))
  await renderOptimize(database)
  await openDiscFilters()
  expect(
    screen.getByText('Recommended by the game for this agent')
  ).toBeTruthy()
  expect(
    screen.getByText(
      '4p · King of the Summit, Shockstar Disco, Swing Jazz, or Thunder Metal'
    )
  ).toBeTruthy()
  // The last two have the 2-piece effect of Swing Jazz.
  expect(
    screen.getByText(
      '2p · King of the Summit, Shockstar Disco, Swing Jazz, Thunder Metal, Bloodwing Nocturne, or Moonlight Lullaby'
    )
  ).toBeTruthy()
  const marked = () =>
    screen
      .getAllByRole('listitem')
      .filter((row) => row.textContent?.includes('Recommended'))
  expect(marked()).toHaveLength(4)
  for (const set of ['Bloodwing Nocturne', 'Moonlight Lullaby']) {
    const rule = (pieces: number, pressed: boolean) =>
      screen.getByRole('button', { name: `Allow ${pieces}p ${set}`, pressed })
    expect(rule(2, true).closest('li')?.textContent).not.toContain(
      'Recommended'
    )
    expect(rule(4, false)).toBeTruthy()
  }
  fireEvent.click(
    screen.getByRole('button', { name: 'Allow 2p Moonlight Lullaby' })
  )
  expect(
    screen.getByText(
      '2p · King of the Summit, Shockstar Disco, Swing Jazz, Thunder Metal, or Bloodwing Nocturne'
    )
  ).toBeTruthy()

  const impact = 'Slot 6 main stat Impact% Recommended'
  expect(screen.getByRole('button', { name: impact, pressed: true }))
  expect(
    screen.getByRole('button', { name: 'Slot 6 main stat HP%', pressed: false })
  ).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Reset 2p' }))
  fireEvent.click(screen.getByRole('button', { name: 'Reset 4p' }))
  fireEvent.click(screen.getByRole('button', { name: impact }))
  expect(screen.getByText('4p · Any set')).toBeTruthy()
  expect(screen.getByRole('button', { name: impact, pressed: false }))
  expect(marked()).toHaveLength(4)
}, 30000)

it('keeps saved disc sets, and restores the ones a new Agent starts with', async () => {
  const { sets } = getRecommendedDiscs('Anby')
  const { database, configId } = setupAnby({
    ...defaultOptConfig('Anby'),
    setFilter2: sets,
  })
  await renderOptimize(database)
  const filters = () => database.optConfigs.get(configId)
  const restore = () =>
    screen.queryByRole('button', { name: 'Restore defaults' })
  expect(filters()?.setFilter2).toEqual(sets)
  expect(screen.getByText('2p set · 4 allowed')).toBeTruthy()

  fireEvent.click(restore()!)
  expect(filters()).toMatchObject(defaultOptConfig('Anby'))
  expect(screen.getByText('2p set · 6 allowed')).toBeTruthy()
  expect(screen.getByText('4p set · 4 allowed')).toBeTruthy()
  expect(restore()).toBeNull()

  // The order in which sets were chosen makes no difference.
  await openDiscFilters()
  const swingJazz = screen.getByRole('button', { name: 'Allow 2p Swing Jazz' })
  fireEvent.click(swingJazz)
  expect(restore()).toBeTruthy()
  fireEvent.click(swingJazz)
  expect(restore()).toBeNull()
}, 30000)

it('widens the disc rules only when that frees a missing slot', async () => {
  const { database, configId } = await openOptimize({
    setFilter4: ['AstralVoice'],
  })
  const allowAny = () =>
    screen.queryByRole('button', { name: 'Allow any set and main stat' })
  // Another Agent wears the only slot 6 disc, whatever its main stat.
  expect(screen.getByText(/no eligible Drive Disc in slot 6/i)).toBeTruthy()
  expect(allowAny()).toBeNull()
  act(() => {
    database.optConfigs.set(configId, { slot4: ['atk_'] })
  })
  expect(screen.getByText(/no eligible Drive Discs in slots 4, 6/i))
  await act(async () => {
    fireEvent.click(allowAny()!)
  })
  expect(database.optConfigs.get(configId)).toMatchObject({
    setFilter4: [],
    slot4: discSlotToMainStatKeys['4'],
    useEquipped: false,
  })
  expect(screen.getByText(/no eligible Drive Disc in slot 6/i)).toBeTruthy()
  expect(allowAny()).toBeNull()
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Disc filters' })
  )
}, 30000)

/** Billy wears the only disc in slot 6 and one of the two W-Engines. */
async function openWithBillysGear() {
  const opened = await openOptimize({
    optWengine: true,
    useEquipped: true,
    useEquippedWengine: true,
  })
  const { database } = opened
  act(() => {
    targetTurboVolt(database)
    database.chars.getOrCreate('Billy')
    database.wengines.new({
      ...initialWengine('DemaraBatteryMarkII'),
      location: 'Billy',
    })
  })
  /** Teammates can bring sheets that still have to load. */
  const setTeammate = (teammate: 'Billy' | null) =>
    act(async () => {
      database.teams.setTeammate('Anby', teammate, 0)
      await vi.dynamicImportSettled()
    })
  return { ...opened, setTeammate }
}

it('leaves squad members’ gear out of both filter dialogs and outdates the results when the squad changes', async () => {
  const { setTeammate } = await openWithBillysGear()
  const start = screen.getByRole<HTMLButtonElement>('button', {
    name: /^optimize$/i,
  })
  fireEvent.click(start)
  await screen.findByText(/Build 1:/, {}, { timeout: 10000 })
  expect(screen.queryByText(/previous search/i)).toBeNull()

  await setTeammate('Billy')
  expect(screen.getByText(/previous search/i)).toBeTruthy()
  expect(start.disabled).toBe(true)

  const closeDialog = async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  }
  await openDiscFilters()
  const discs = within(screen.getByRole('dialog', { name: 'Disc filters' }))
  expect(discs.getByText(/squad members’ discs are always left/)).toBeTruthy()
  expect(discs.getByText('Disc 5').textContent).toBe('Disc 5 1')
  expect(discs.getByText('Disc 6').textContent).toBe('Disc 6 0')
  await setTeammate(null)
  expect(discs.getByText('Disc 6').textContent).toBe('Disc 6 1')
  await closeDialog()
  expect(start.disabled).toBe(false)

  fireEvent.click(
    screen.getByRole('button', { name: 'W-Engine filters and conditionals' })
  )
  const wengines = within(screen.getByRole('dialog'))
  await wengines.findByText('Demara Battery Mark II', {}, { timeout: 20000 })
  expect(
    wengines.getByText(/squad members’ W-Engines are always left/)
  ).toBeTruthy()
  const counts = () => [
    wengines.getByRole('button', { name: /^Stun,/ }).textContent,
    wengines
      .getByText('Demara Battery Mark II')
      .closest('.MuiCardHeader-root')
      ?.querySelector('.MuiCardHeader-action')?.textContent,
  ]
  expect(counts()).toEqual(['2', '2'])
  await setTeammate('Billy')
  expect(counts()).toEqual(['1', '1'])
  await closeDialog()
}, 60000)

it('names squad members’ gear as the reason only for gear that they alone hold back', async () => {
  const { database, configId, setTeammate } = await openWithBillysGear()
  act(() => {
    const free = database.wengines.values.find(({ location }) => !location)!
    database.wengines.remove(free.id)
    database.optConfigs.set(configId, { slot4: ['atk_'] })
  })
  const requirements = () =>
    within(currentStatus())
      .getAllByRole('listitem')
      .map((item) => item.textContent)
  expect(requirements()).toEqual([
    expect.stringMatching(/^No eligible Drive Disc in slot 4 /),
  ])
  await setTeammate('Billy')
  const [wengine, disc, ...rest] = requirements()
  expect(rest).toEqual([])
  expect(wengine).toMatch(/^The only W-Engines .* worn by other squad members/)
  expect(disc).toMatch(/^No eligible Drive Disc in slot 4 /)
  expect(disc).toMatch(/Drive Discs for slot 6 .* worn by other squad members/)
  // Without equipped gear, it isn't the squad that rules them out.
  act(() => {
    database.optConfigs.set(configId, {
      useEquipped: false,
      useEquippedWengine: false,
    })
  })
  expect(requirements()).toEqual([
    expect.stringMatching(/^No eligible W-Engine /),
    expect.stringMatching(/^No eligible Drive Discs in slots 4, 6 /),
  ])
  // Widening the disc rules can't free a disc that the squad holds back.
  const allowAny = () =>
    screen.queryByRole('button', { name: 'Allow any set and main stat' })
  act(() => {
    database.optConfigs.set(configId, { useEquipped: true })
  })
  expect(allowAny()).toBeTruthy()
  act(() => {
    database.optConfigs.set(configId, {
      slot4: [...discSlotToMainStatKeys['4']],
    })
  })
  expect(requirements()[1]).toMatch(/^The only Drive Discs for slot 6 /)
  expect(allowAny()).toBeNull()
}, 30000)

it('names the protected Agents while equipped gear is allowed, and outdates the results when their gear goes', async () => {
  const { database, configId } = await openWithBillysGear()
  const start = screen.getByRole<HTMLButtonElement>('button', {
    name: /^optimize$/i,
  })
  const keepGear = (key: CharacterKey, keepGear: boolean) =>
    act(() => {
      database.charMeta.set(key, { keepGear })
    })
  const protectedAgents = () =>
    screen.queryAllByText(/^\d protected agent/).map((text) => text.textContent)
  fireEvent.click(start)
  await screen.findByText(/Build 1:/, {}, { timeout: 10000 })
  act(() => {
    database.chars.getOrCreate('Nicole')
  })
  // Anby uses her own gear, Nicole has none and Ellen isn't in the roster.
  for (const key of ['Anby', 'Nicole', 'Ellen'] as const) keepGear(key, true)
  expect(protectedAgents()).toEqual([
    '1 protected agent · Nicole',
    '1 protected agent · Nicole',
  ])
  expect(screen.queryByText(/previous search/i)).toBeNull()

  keepGear('Billy', true)
  expect(protectedAgents()).toEqual([
    '2 protected agents · Billy, Nicole',
    '2 protected agents · Billy, Nicole',
  ])
  expect(screen.getByText(/previous search/i)).toBeTruthy()
  expect(start.disabled).toBe(true)
  fireEvent.click(
    screen.getByRole('button', { name: 'W-Engine filters and conditionals' })
  )
  const stun = () =>
    within(screen.getByRole('dialog')).getByRole('button', { name: /^Stun,/ })
      .textContent
  expect(stun()).toBe('1')
  keepGear('Billy', false)
  expect(stun()).toBe('2')
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(start.disabled).toBe(false)

  const filters = (change: Partial<OptConfig>) =>
    act(() => {
      database.optConfigs.set(configId, change)
    })
  filters({ useEquipped: false })
  expect(protectedAgents()).toHaveLength(1)
  filters({ useEquippedWengine: false })
  expect(protectedAgents()).toEqual([])
  filters({ useEquippedWengine: true, optWengine: false })
  expect(protectedAgents()).toEqual([])
  filters({ optWengine: true })
  expect(protectedAgents()).toHaveLength(1)
  keepGear('Nicole', false)
  expect(protectedAgents()).toEqual([])
}, 60000)

it('names protected gear as the reason for an empty slot or a missing W-Engine', async () => {
  const { database, configId, setTeammate } = await openWithBillysGear()
  act(() => {
    const free = database.wengines.values.find(({ location }) => !location)!
    database.wengines.remove(free.id)
    database.charMeta.set('Billy', { keepGear: true })
  })
  const requirements = () =>
    within(currentStatus())
      .getAllByRole('listitem')
      .map((item) => item.textContent)
  expect(requirements()).toEqual([
    expect.stringMatching(/^The only W-Engines .* worn by protected agents\./),
    expect.stringMatching(
      /^The only Drive Discs for slot 6 .* worn by protected agents\./
    ),
  ])
  // Widening the disc rules can't free a protected disc.
  const allowAny = () =>
    screen.queryByRole('button', { name: 'Allow any set and main stat' })
  act(() => {
    database.optConfigs.set(configId, { slot5: ['def_'] })
  })
  expect(allowAny()).toBeTruthy()
  act(() => {
    database.optConfigs.set(configId, {
      slot5: [...discSlotToMainStatKeys['5']],
    })
  })
  expect(allowAny()).toBeNull()

  // In the squad, his gear stays out whether or not he is protected.
  await setTeammate('Billy')
  expect(requirements()).toEqual([
    expect.stringMatching(/ worn by other squad members\./),
    expect.stringMatching(/ worn by other squad members\./),
  ])
  act(() => {
    const [wengine] = database.wengines.values
    database.wengines.new({ ...wengine, location: 'Nicole' })
    const disc = database.discs.values.find(({ slotKey }) => slotKey === '6')!
    database.discs.new({ ...disc, location: 'Nicole' })
    database.charMeta.set('Nicole', { keepGear: true })
  })
  expect(requirements()).toEqual([
    expect.stringMatching(/ worn by other squad members or protected agents\./),
    expect.stringMatching(/ worn by other squad members or protected agents\./),
  ])

  // Without equipped gear, it isn't the protection that rules them out.
  act(() => {
    database.optConfigs.set(configId, {
      useEquipped: false,
      useEquippedWengine: false,
    })
  })
  expect(requirements()).toEqual([
    expect.stringMatching(/^No eligible W-Engine /),
    expect.stringMatching(/^No eligible Drive Disc in slot 6 /),
  ])
}, 30000)

it('starts with any disc set and restricts only the chosen rule', async () => {
  await openOptimize()
  await openDiscFilters()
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
  await openDiscFilters()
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
  const resetPair = screen.getByRole('button', { name: 'Reset 2p' })
  await act(async () => resetPair.focus())
  await act(async () => {
    fireEvent.click(resetPair)
  })
  expect(document.activeElement).toBe(screen.getByText('2p · Any set'))
  expect(first.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(pair)
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Reset 4p' }))
  })
  expect(document.activeElement).toBe(screen.getByText('4p · Any set'))
  expect(first.getAttribute('aria-pressed')).toBe('false')
  expect(screen.getByText('2p · Bloodwing Nocturne')).toBeTruthy()
}, 20000)

it('lists every missing input for an empty inventory and opens the target picker', async () => {
  const { database } = setupAnby({})
  // Phoenix isn't in the squad
  database.teams.setTargetHit('Anby', {
    sheet: 'Phoenix',
    name: 'basicAbloomDmg',
    dim: 'anomalyDmg',
  })
  await renderOptimize(database)
  const requirements = within(currentStatus())
  expect(requirements.getByText(/this target is unavailable/i)).toBeTruthy()
  expect(requirements.getByText(/no W-Engines in your inventory/i)).toBeTruthy()
  expect(
    requirements.getByText(
      /no Drive Discs in your inventory for slots 1, 2, 3, 4, 5, 6/i
    )
  ).toBeTruthy()
  expect(
    requirements
      .getByRole('link', { name: /W-Engine inventory/i })
      .getAttribute('href')
  ).toBe('/wengines')
  expect(
    requirements
      .getByRole('link', { name: /Drive Disc inventory/i })
      .getAttribute('href')
  ).toBe('/discs')
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: 'Optimize' }).disabled
  ).toBe(true)
  fireEvent.click(requirements.getByRole('button', { name: 'Choose target' }))
  expect(
    await screen.findByRole('button', {
      name: /^Unavailable /,
      expanded: true,
    })
  ).toBeTruthy()
}, 20000)

it('distinguishes missing gear from excluded gear and opens the relevant filters', async () => {
  const { database } = await openOptimize({
    optWengine: true,
    wEngineTypes: ['attack'],
  })
  act(() => {
    database.discs.remove(
      database.discs.values.find((disc) => disc.slotKey === '2')!.id
    )
  })
  const requirements = within(currentStatus())
  expect(
    requirements.getByText(/no Drive Disc in your inventory for slot 2/i)
  ).toBeTruthy()
  expect(
    requirements.getByText(/no eligible Drive Disc in slot 6/i)
  ).toBeTruthy()
  expect(requirements.getByText(/no eligible W-Engine/i)).toBeTruthy()
  expect(
    requirements.queryByRole('link', { name: /W-Engine inventory/i })
  ).toBeNull()
  fireEvent.click(
    requirements.getByRole('button', { name: 'Adjust W-Engine filters' })
  )
  const dialog = within(
    await screen.findByRole('dialog', {
      name: 'W-Engine filters and conditionals',
    })
  )
  fireEvent.click(dialog.getByRole('button', { name: /close/i }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  fireEvent.click(
    requirements.getByRole('button', { name: 'Adjust disc filters' })
  )
  fireEvent.click(
    await screen.findByRole('button', { name: /use equipped discs/i })
  )
  expect(requirements.queryByText(/no eligible Drive Disc/i)).toBeNull()
  expect(
    requirements.getByText(/no Drive Disc in your inventory for slot 2/i)
  ).toBeTruthy()
}, 30000)

it('keeps a chosen disc set with no eligible discs visible in relevant sets', async () => {
  await openOptimize()
  await openDiscFilters()
  const name = 'Allow 2p Branch & Blade Song'
  expect(screen.queryByRole('button', { name })).toBeNull()
  const toggle = screen.getByRole('button', { name: 'Show all sets' })
  act(() => toggle.focus())
  fireEvent.click(toggle)
  expect(screen.getByRole('button', { name: 'Show relevant sets' })).toBe(
    toggle
  )
  const choice = await screen.findByRole('button', { name, pressed: false })
  expect(document.activeElement).toBe(toggle)
  fireEvent.click(choice)
  fireEvent.click(screen.getByRole('button', { name: 'Show relevant sets' }))
  expect(screen.getByText('2p · Branch & Blade Song')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name, pressed: true }))
  expect(screen.getByText('2p · Any set')).toBeTruthy()
  expect(screen.queryByRole('button', { name })).toBeNull()
}, 20000)

it('reopens saved disc set rules and searches only the allowed combinations', async () => {
  const { database, view } = await openOptimize({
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
  await openDiscFilters()
  fireEvent.click(screen.getByRole('button', { name: 'Allow 4p Astral Voice' }))
  fireEvent.click(screen.getByRole('button', { name: 'Allow 2p Astral Voice' }))
  view.unmount()

  await renderOptimize(new ZzzDatabase(1, database.storage))
  await openDiscFilters()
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
  await openDiscFilters()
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
  expect(screen.getByRole('button', { name: 'Edit equipment' })).toBeTruthy()
  expect(screen.getByText(/complete the requirements above/i)).toBeTruthy()
  expect(screen.queryByText(/ready to search/i)).toBeNull()
  // The recommended target is enough to search with
  expect(currentStatus().textContent).not.toMatch(/target/i)
  expect(screen.getByText(/equip a W-Engine/i)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Optimize W-Engine' }))
  expect(screen.getByText(/no eligible Drive Disc in slot 6/i)).toBeTruthy()
  expect(start().disabled).toBe(true)
  act(() => {
    database.optConfigs.set(configId, { useEquipped: true })
  })
  expect(start().disabled).toBe(false)
  expect(screen.queryByText(/no eligible Drive Disc/i)).toBeNull()
  expect(screen.queryByText(/complete the requirements above/i)).toBeNull()
  expect(screen.getByText(/ready to search/i)).toBeTruthy()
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
  expect(screen.getByText(/ready to search/i)).toBeTruthy()
  fireEvent.click(start)
  expect(await screen.findByText(/no builds match/i)).toBeTruthy()
  expect(screen.getByText('0 builds found')).toBeTruthy()
  expect(screen.queryByText(/ready to search/i)).toBeNull()
  expect(screen.getByText(/allow more disc sets/i)).toBeTruthy()
  expect(screen.queryByText(/widen or remove a stat limit/i)).toBeNull()
  expect(
    screen.getByRole('button', { name: 'Adjust disc filters' })
  ).toBeTruthy()
  expect(start.disabled).toBe(false)
  await act(async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'Allow any set and main stat' })
    )
  })
  expect(database.optConfigs.get(configId)?.setFilter4).toEqual([])
  expect(screen.queryByText(/no builds match/i)).toBeNull()
  expect(screen.queryByText('0 builds found')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Search details' })).toBeNull()
  expect(screen.queryByText(/allow more disc sets/i)).toBeNull()
  expect(screen.getByText(/ready to search/i)).toBeTruthy()
  expect(start.disabled).toBe(false)
})

it('saves a DMG Bonus stat limit and toggles and removes it independently of ATK', async () => {
  const { database, storage } = setupRemielle()
  const view = await renderOptimize(database)
  const button = (name: string) => screen.getByRole('button', { name })
  const select = async (label: string, option: string, current?: string) => {
    fireEvent.click(button(label))
    if (current)
      expect(
        screen.getByRole('menuitemradio', { name: current, checked: true })
      ).toBeTruthy()
    fireEvent.click(
      screen.getByRole(current ? 'menuitemradio' : 'menuitem', { name: option })
    )
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  }
  await select('Add stat limit', 'ATK')
  const atk = screen.getByRole('textbox', { name: 'Minimum ATK' })
  fireEvent.change(atk, { target: { value: '1500' } })
  fireEvent.blur(atk)
  await select('Add stat limit', 'DMG Bonus%')
  const attributePicker = button('DMG Bonus attribute: No attribute')
  await select('DMG Bonus attribute: No attribute', 'Electric', 'No attribute')
  expect(button('DMG Bonus attribute: Electric')).toBe(attributePicker)
  await select('Electric DMG Bonus value type: Final', 'Combat', 'Final')
  const bound = within(
    screen.getAllByRole('group', { name: /Electric DMG Bonus/ })[0]
  )
  fireEvent.click(bound.getByRole('button', { name: 'Max', pressed: false }))
  const bonus = () =>
    screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Maximum Electric DMG Bonus%',
    })
  act(() => bonus().focus())
  fireEvent.change(bonus(), { target: { value: '12.5' } })
  fireEvent.keyDown(bonus(), { key: 'Enter' })
  expect(document.activeElement).toBe(bonus())
  expect(bonus().value).toBe('12.5')
  const toggle = () => button('Enable Electric DMG Bonus limit')
  expect(toggle().getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(toggle())
  expect(toggle().getAttribute('aria-pressed')).toBe('false')
  expect(button('Enable ATK limit').getAttribute('aria-pressed')).toBe('true')

  view.unmount()
  await renderOptimize(new ZzzDatabase(1, storage))
  expect(bonus().value).toBe('12.5')
  expect(button('Electric DMG Bonus value type: Combat')).toBeTruthy()
  expect(toggle().getAttribute('aria-pressed')).toBe('false')
  fireEvent.click(toggle())
  expect(toggle().getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(button('Delete Electric DMG Bonus limit'))
  expect(screen.queryByRole('button', { name: /DMG Bonus/ })).toBeNull()
  expect(screen.getByDisplayValue('1500')).toBe(
    screen.getByRole('textbox', { name: 'Minimum ATK' })
  )
  expect(button('Enable ATK limit').getAttribute('aria-pressed')).toBe('true')
}, 30000)

it('removes only the requested set rule when all six slot counts stay the same', async () => {
  const { database } = await openOptimize({
    optWengine: true,
    useEquipped: true,
    setFilter2: ['BloodwingNocturne'],
    setFilter4: ['ChaoticMetal'],
  })
  act(() => targetTurboVolt(database))
  const slotCounts = () =>
    allDiscSlotKeys.map((slot) => screen.getByText(`Disc ${slot}`).textContent)
  const before = slotCounts()
  const start = () =>
    fireEvent.click(screen.getByRole('button', { name: /^optimize$/i }))
  start()
  expect(await screen.findByText(/no builds match/i)).toBeTruthy()
  fireEvent.click(
    screen.getByRole('button', { name: 'Remove 4p set · Chaotic Metal' })
  )
  expect(screen.queryByText(/no builds match/i)).toBeNull()
  expect(slotCounts()).toEqual(before)
  expect(screen.queryByText('4p set · Chaotic Metal')).toBeNull()
  expect(screen.getByText('2p set · Bloodwing Nocturne')).toBeTruthy()
  start()
  expect(
    await screen.findByText(/Build 1:/, {}, { timeout: 10000 })
  ).toBeTruthy()
}, 30000)

it('reopens saved disc filters with only the chosen restrictions cleared', async () => {
  const { database, view } = await openOptimize({
    levelLow: 10,
    slot4: ['atk_'],
    slot5: ['hp_'],
    setFilter2: ['AstralVoice', 'BloodwingNocturne'],
  })
  expect(screen.getByText('2p set · 2 allowed')).toBeTruthy()
  expect(screen.getByText('Disc levels · 10–15')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Remove Slot 4 · ATK%' }))
  expect(screen.getByText('Disc 4').textContent).toContain('1')
  fireEvent.click(
    screen.getByRole('button', { name: 'Remove Disc levels · 10–15' })
  )
  view.unmount()
  await renderOptimize(new ZzzDatabase(1, database.storage))
  expect(screen.queryByText(/Slot 4 ·/)).toBeNull()
  expect(screen.queryByText(/Disc levels ·/)).toBeNull()
  expect(screen.getByText('Slot 5 · HP%')).toBeTruthy()
  await openDiscFilters()
  expect(
    screen.getByRole<HTMLInputElement>('slider', { name: 'Minimum disc level' })
      .value
  ).toBe('0')
  const reset = screen.getByRole('button', { name: /reset 2p/i })
  fireEvent.click(reset)
  fireEvent.keyDown(reset, { key: 'Escape' })
  expect(screen.queryByText('2p set · 2 allowed')).toBeNull()
  expect(screen.getByText('Slot 5 · HP%')).toBeTruthy()
}, 30000)

it('resets W-Engine filters to the Agent’s defaults without turning W-Engine search off', async () => {
  const { database, configId } = await openOptimize({
    optWengine: true,
    wlevelLow: 60,
    wEngineTypes: ['stun'],
    slot4: ['atk_'],
  })
  const wengines = () =>
    within(screen.getByRole('group', { name: 'W-Engine defaults' }))
  const resets = () =>
    screen.queryAllByRole('button', { name: 'Restore defaults' })
  expect(wengines().getByText('Specialty · Stun')).toBeTruthy()
  // Only the disc filters differ from the defaults here.
  expect(resets()).toHaveLength(1)

  fireEvent.click(screen.getByRole('button', { name: /^Remove Specialty/ }))
  fireEvent.click(screen.getByRole('button', { name: /^Remove W-Engine lev/ }))
  expect(database.optConfigs.get(configId)).toMatchObject({
    wlevelLow: 0,
    wlevelHigh: 60,
    wEngineTypes: [...allSpecialtyKeys],
  })
  fireEvent.click(resets()[0])
  expect(database.optConfigs.get(configId)).toMatchObject({
    optWengine: true,
    wlevelLow: 60,
    wlevelHigh: 60,
    wEngineTypes: ['stun'],
    slot4: ['atk_'],
  })
  expect(wengines().getByText('Specialty · Stun')).toBeTruthy()
}, 30000)

it('distinguishes defaults and removes active equipment rules independently', async () => {
  const { database } = await openOptimize({
    wlevelLow: 20,
    wEngineTypes: ['attack'],
  })
  act(() => targetTurboVolt(database))
  const defaults = screen.getByRole('group', { name: 'Disc defaults' })
  expect(within(defaults).getByText('Disc levels · 15')).toBeTruthy()
  expect(within(defaults).getByText('4p + 2p only')).toBeTruthy()
  expect(screen.queryByText(/Specialty ·/)).toBeNull()
  expect(screen.queryByText(/W-Engine levels ·/)).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Optimize W-Engine' }))
  const remove = (name: string) =>
    act(async () => {
      fireEvent.click(screen.getByRole('button', { name: `Remove ${name}` }))
    })
  const start = screen.getByRole<HTMLButtonElement>('button', {
    name: /^optimize$/i,
  })
  expect(screen.getByText('W-Engine levels · 20–60')).toBeTruthy()
  await remove('Specialty · Attack')
  expect(screen.queryByText(/Specialty ·/)).toBeNull()
  expect(start.disabled).toBe(true)
  await remove('Other agents’ discs excluded')
  expect(start.disabled).toBe(false)
  await remove('4p + 2p only')
  await remove('Other agents’ W-Engines excluded')
  expect(screen.getByText('W-Engine levels · 20–60')).toBeTruthy()
  await remove('W-Engine levels · 20–60')
  expect(screen.queryByText(/W-Engine levels ·/)).toBeNull()
  expect(
    screen.getByRole('button', { name: 'W-Engine filters and conditionals' })
  ).toBe(document.activeElement)
  expect(screen.getByText('Disc levels · 15')).toBeTruthy()
  await remove('Disc levels · 15')
  expect(screen.queryByRole('group', { name: 'Disc defaults' })).toBeNull()
  expect(screen.queryByRole('button', { name: /^Remove / })).toBeNull()
}, 30000)

it('keeps focus when committing a stat limit and distinguishes empty, current and previous results', async () => {
  const { database, configId } = await openOptimize({
    optWengine: true,
    useEquipped: true,
  })
  act(() => targetTurboVolt(database))
  fireEvent.click(screen.getByRole('button', { name: 'Add stat limit' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'ATK' }))
  const limit = screen.getByRole<HTMLInputElement>('textbox', {
    name: 'Minimum ATK',
  })
  act(() => limit.focus())
  fireEvent.change(limit, { target: { value: '999999' } })
  fireEvent.keyDown(limit, { key: 'Enter' })
  expect(limit.matches(':focus')).toBe(true)
  expect(limit.value).toBe('999999')
  act(() => {
    database.optConfigs.set(configId, ({ statFilters }) => ({
      statFilters: [
        {
          tag: { q: 'hp', qt: 'final' },
          value: 1,
          isMax: false,
          disabled: true,
        },
        ...statFilters,
      ],
    }))
  })

  const start = () =>
    fireEvent.click(screen.getByRole('button', { name: /^optimize$/i }))
  start()
  expect(
    await screen.findByText(/no builds match/i, {}, { timeout: 10000 })
  ).toBeTruthy()
  expect(screen.getByText('0 builds found')).toBeTruthy()
  expect(screen.queryByRole('progressbar')).toBeNull()
  // It names the limit that no build can reach, and how close they come.
  expect((await screen.findByText(/best build reaches/i)).textContent).toMatch(
    /ATK of at least 999999: the best build reaches \d+/
  )
  // Deleting a limit that is switched off doesn't outdate the check.
  fireEvent.click(screen.getByRole('button', { name: 'Delete HP limit' }))
  fireEvent.click(screen.getByRole('button', { name: 'Disable the ATK limit' }))
  expect(
    screen
      .getByRole('button', { name: 'Enable ATK limit' })
      .getAttribute('aria-pressed')
  ).toBe('false')
  fireEvent.click(screen.getByRole('button', { name: 'Delete ATK limit' }))
  expect(screen.queryByRole('textbox', { name: 'Minimum ATK' })).toBeNull()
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
  expect(
    screen.queryByText(
      /ready to search|complete the requirements above|no builds match/i
    )
  ).toBeNull()
  expect(screen.queryByText(/vs equipped/)).toBeNull()
  expect(screen.queryByRole('progressbar')).toBeNull()
}, 30000)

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
