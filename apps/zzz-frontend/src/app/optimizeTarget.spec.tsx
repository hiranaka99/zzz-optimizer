import { createTestDBStorage } from '@genshin-optimizer/common/database'
import { getTeamTarget, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import {
  currentStatus,
  openBuildsTab,
  optimizeButton,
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
})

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
})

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
})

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
})

function sheetScore(label: string) {
  const section = screen
    .getByRole('heading', { name: /^Character Mechanics/ })
    .closest('section')!
  const row = within(section).getByText(label).closest('li')!
  return within(row).getByText(/^\d+(\.\d+)?$/).textContent
}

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
  fireEvent.click(optimizeButton())
  const first = await screen.findByText(/Build 1:/)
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
  expect(optimizeButton().disabled).toBe(true)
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
  expect(optimizeButton().disabled).toBe(false)
})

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
  fireEvent.click(optimizeButton())
  const second = await screen.findByText(/Build 2:/)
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
  expect(optimizeButton().disabled).toBe(true)
  expect(screen.queryByText(/Build [12]:/)).toBeNull()
  choose(warning, 'Voidflare 2', 'Jane')
  expect(
    screen.getByRole('button', { name: /Target Physical · Luminize/ })
  ).toBeTruthy()
  expect(optimizeButton().disabled).toBe(false)
})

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
})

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
})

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
