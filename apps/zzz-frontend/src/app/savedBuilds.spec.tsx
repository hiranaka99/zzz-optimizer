import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  initialWengine,
  loadLiveImport,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import initial from '@genshin-optimizer/zzz/db/liveImport/examples/01-initial-connection.json'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import {
  linkGame,
  renderOptimize,
  setupAnby,
  targetTurboVolt,
} from './optimizeTestUtils'

beforeAll(loadLiveImport)

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
})

/** Anby wears a W-Engine and six discs, and better discs are in the inventory. */
function setup() {
  const { database } = setupAnby({
    levelLow: 0,
    optWengine: true,
    useEquipped: true,
    useEquippedWengine: true,
  })
  const addDiscs = (level: number, location: 'Anby' | '') =>
    objKeyMap(allDiscSlotKeys, (slotKey) =>
      database.discs.new({
        slotKey,
        setKey: Number(slotKey) <= 4 ? 'AstralVoice' : 'BloodwingNocturne',
        rarity: 'S',
        level,
        mainStatKey: discSlotToMainStatKeys[slotKey][0],
        substats: [
          { key: 'pen', upgrades: 1 },
          { key: 'def_', upgrades: 1 },
          { key: 'crit_dmg_', upgrades: 1 + level / 3 },
        ],
        location,
        lock: false,
        trash: false,
      })
    )
  const wengineId = database.wengines.new({
    ...initialWengine('DemaraBatteryMarkII'),
    location: 'Anby',
  })
  const worn = addDiscs(0, 'Anby')
  const better = addDiscs(15, '')
  return { database, worn, better, wengineId }
}

const list = () => within(screen.getByRole('region', { name: 'Saved builds' }))
const row = (name: string) => list().getByRole('group', { name })
const names = () =>
  list()
    .queryAllByRole('group')
    .map((group) => group.getAttribute('aria-label'))
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }))
/** Saves in the open dialog, under the suggested name without another one. */
async function save(name?: string) {
  const dialog = within(await screen.findByRole('dialog'))
  if (name)
    fireEvent.change(dialog.getByRole('textbox', { name: 'Name' }), {
      target: { value: name },
    })
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}
/** The row's value for the current target, and its change from equipped gear. */
const score = (name: string) => row(name).textContent!

it('keeps a result under the suggested name through another search and a reload', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database, better, wengineId } = setup()
  targetTurboVolt(database)
  const view = await renderOptimize(database)
  const optimize = () =>
    fireEvent.click(screen.getByRole('button', { name: /^optimize$/i }))
  optimize()
  await screen.findByText(/Build 1:/, {}, { timeout: 10000 })
  const results = database.optConfigs.values[0].generatedBuildListId!
  click('Save build 1')
  await save()
  const [name] = names()
  expect(name).toMatch(/Turbo Volt/)
  expect(score(name!)).toMatch(/DMG [\d.]+\+[\d.]+% vs equipped/)
  expect(score(name!)).toMatch(/From a search: .*Turbo Volt.* · DMG · /)

  // Leaves only the worn discs for the next search.
  const run = database.generatedBuildList.get(results)
  act(() => {
    database.optConfigs.set(database.optConfigs.keys[0], {
      levelLow: 0,
      levelHigh: 0,
    })
  })
  optimize()
  await waitFor(
    () => expect(database.generatedBuildList.get(results)).not.toBe(run),
    { timeout: 10000 }
  )
  expect(names()).toEqual([name])
  view.unmount()
  const reopened = new ZzzDatabase(1, database.storage)
  await renderOptimize(reopened)
  expect(names()).toEqual([name])
  const [saved] = reopened.generatedBuildList.savedBuilds('Anby')
  expect(saved.gear).toMatchObject({ discIds: better, wengineId })
}, 60000)

it('recalculates with the target, enemy, squad and gear of now', async () => {
  const { database, better } = setup()
  targetTurboVolt(database)
  database.chars.getOrCreate('Caesar')
  database.generatedBuildList.saveBuild({
    agent: 'Anby',
    name: 'Mine',
    gear: { discIds: better, wengineId: database.wengines.keys[0] },
  })
  await renderOptimize(database)
  const value = () =>
    within(row('Mine')).getByText(/^[\d.]+$/, { selector: ':not(dd) > strong' })
      .textContent
  const seen = [value()]
  const change = async (edit: () => void) => {
    act(edit)
    // The sheet of a new teammate hides the page while it loads.
    await waitFor(() => expect(seen).not.toContain(value()), { timeout: 10000 })
    seen.push(value())
  }
  await change(() => database.teams.set('Anby', { enemyDef: 2000 }))
  await change(() => {
    database.teams.setTeammate('Anby', 'Caesar', 0)
    database.teams.setTargetSettings('Anby', {
      conditionals: [
        {
          sheet: 'Caesar',
          condKey: 'radiant_aegis',
          src: 'Caesar',
          dst: null,
          condValue: 1,
        },
      ],
    })
  })
  await change(() => {
    database.discs.set(better[2], { level: 12 })
  })
  await change(() => {
    database.teams.setTargetHit('Anby', {
      sheet: 'stat',
      name: 'hp',
      dim: 'final',
    })
  })
  expect(score('Mine')).toMatch(/HP [\d.]+\+[\d.]+% vs equipped/)
  act(() => targetTurboVolt(database))
  await change(() => {
    database.teams.setTargetHit('Anby', {
      sheet: 'Anby',
      name: 'BasicAttackTurboVolt_0',
      dim: 'dazeBuildup',
    })
  })
  expect(score('Mine')).toMatch(/Daze [\d.]+/)
}, 60000)

it('saves the equipped gear with empty slots, and shows it without a value if the target is inactive', async () => {
  const { database, worn, wengineId } = setup()
  database.discs.set(worn[3], { location: '' })
  // Only Cannon Rotor deals this hit.
  database.teams.setTargetHit('Anby', {
    sheet: 'CannonRotor',
    name: 'damage',
    dim: 'standardDmg',
  })
  const view = await renderOptimize(database)
  expect(names()).toEqual([])
  click('Save equipped gear')
  await save()
  click('Save equipped gear')
  await save()
  expect(names().sort()).toEqual(['Equipped gear', 'Equipped gear (2)'])
  expect(score('Equipped gear')).not.toMatch(/DMG|vs equipped/)
  expect(score('Equipped gear')).toMatch(/Empty: Disc 3/)
  expect(score('Equipped gear')).toMatch(/Demara Battery Mark II/)
  view.unmount()
  const reopened = new ZzzDatabase(1, database.storage)
  await renderOptimize(reopened)
  for (const { gear } of reopened.generatedBuildList.savedBuilds('Anby'))
    expect(gear).toMatchObject({
      discIds: { ...worn, 3: undefined },
      wengineId,
    })
  expect(score('Equipped gear')).toMatch(/No slot changes/)
}, 60000)

it('shows the value of builds that enable a target the equipped gear lacks', async () => {
  const { database, worn, better, wengineId } = setup()
  const key = 'Billy'
  database.dbMeta.set({ optCharKey: key })
  database.chars.getOrCreate(key)
  database.teams.getOrCreate(key)
  for (const id of Object.values(worn))
    database.discs.set(id, { location: key })
  database.wengines.set(wengineId, { location: key })
  // Only an Attack Agent with Cannon Rotor deals this hit.
  database.teams.setTargetHit(key, {
    sheet: 'CannonRotor',
    name: 'damage',
    dim: 'standardDmg',
  })
  const cannon = database.wengines.new(initialWengine('CannonRotor'))
  for (const [name, discIds, wengine] of [
    ['Weak', worn, cannon],
    ['Strong', better, cannon],
    ['Unable', better, wengineId],
  ] as const)
    database.generatedBuildList.saveBuild({
      agent: key,
      name,
      gear: { discIds, wengineId: wengine },
    })
  await renderOptimize(database)
  const value = (name: string) => Number(score(name).match(/DMG ([\d.]+)/)?.[1])
  await waitFor(() => expect(value('Weak')).toBeGreaterThan(0))
  const weak = value('Weak')
  expect(value('Strong')).toBeGreaterThan(weak)
  for (const name of ['Weak', 'Strong', 'Unable'])
    expect(score(name)).not.toMatch(/vs /)
  expect(score('Unable')).not.toMatch(/DMG/)

  click('Compare the other builds with Weak')
  await waitFor(() => expect(score('Strong')).toMatch(/\+[\d.]+% vs Weak/))
  expect(score('Strong')).toContain(`vs Weak (${weak})`)
  expect(score('Unable')).not.toMatch(/DMG|vs /)
  click('Compare the other builds with Unable')
  await waitFor(() => expect(score('Strong')).not.toMatch(/vs /))
  expect(value('Weak')).toBe(weak)

  // The same values as with the hit's W-Engine equipped.
  const strong = value('Strong')
  act(() => {
    database.wengines.set(cannon, { location: key })
  })
  click('Compare with equipped')
  await waitFor(() => expect(score('Strong')).toMatch(/vs equipped/))
  expect(value('Strong')).toBe(strong)
  expect(value('Weak')).toBe(weak)
}, 60000)

it('shows key stats when a saved build enables a target, and marks builds that lack an equipped target as unavailable', async () => {
  const { database, worn, better, wengineId } = setup()
  const key = 'Billy'
  database.dbMeta.set({ optCharKey: key })
  database.chars.getOrCreate(key)
  database.teams.getOrCreate(key)
  for (const id of Object.values(worn))
    database.discs.set(id, { location: key })
  database.wengines.set(wengineId, { location: key })
  const cannonRef = {
    sheet: 'CannonRotor',
    name: 'damage',
    dim: 'standardDmg',
  } as const
  database.teams.setTargetHit(key, cannonRef)
  const cannon = database.wengines.new(initialWengine('CannonRotor'))
  for (const [name, discIds, wengine] of [
    ['Weak', worn, cannon],
    ['Strong', better, cannon],
    ['Unable', better, wengineId],
    ['NoEngine', better, undefined],
  ] as const)
    database.generatedBuildList.saveBuild({
      agent: key,
      name,
      gear: { discIds, wengineId: wengine },
    })
  await renderOptimize(database)
  const value = (name: string) => Number(score(name).match(/DMG ([\d.]+)/)?.[1])
  await waitFor(() => expect(value('Weak')).toBeGreaterThan(0))

  // Case 1: equipped gear can't do the target, saved builds with Cannon Rotor can.
  for (const name of ['Weak', 'Strong']) {
    expect(score(name)).toMatch(/CRIT Rate/)
    expect(score(name)).toMatch(/CRIT DMG/)
    expect(score(name)).toMatch(/ATK/)
    expect(score(name)).not.toMatch(/vs |unavailable/i)
  }
  for (const name of ['Unable', 'NoEngine']) {
    expect(score(name)).not.toMatch(/DMG|vs |CRIT Rate|unavailable/i)
  }

  // Comparing with a build that can do the target flags builds that can't.
  click('Compare the other builds with Weak')
  await waitFor(() => expect(score('Strong')).toMatch(/\+[\d.]+% vs Weak/))
  for (const name of ['Unable', 'NoEngine']) {
    expect(score(name)).toContain('Target unavailable with this build')
    expect(score(name)).not.toMatch(/DMG|-100%|vs Weak|CRIT Rate/)
  }

  // Case 2: equipped gear can do the target, saved builds without Cannon Rotor can't.
  act(() => {
    database.wengines.set(cannon, { location: key })
  })
  click('Compare with equipped')
  await waitFor(() => expect(score('Strong')).toMatch(/vs equipped/))
  for (const name of ['Weak', 'Strong']) {
    expect(score(name)).toMatch(/CRIT Rate/)
    expect(score(name)).not.toMatch(/unavailable/i)
  }
  for (const name of ['Unable', 'NoEngine']) {
    expect(score(name)).toContain('Target unavailable with this build')
    expect(score(name)).not.toMatch(/DMG|-100%|vs equipped|CRIT Rate/)
  }
  expect(score('NoEngine')).toContain('Empty: W-Engine')

  // Pinning a build that can't do the target doesn't compare other builds with 0.
  click('Compare the other builds with Unable')
  await waitFor(() => expect(score('Strong')).not.toMatch(/vs /))
  expect(score('Strong')).toMatch(/DMG [\d.]+/)
  expect(score('Strong')).toMatch(/CRIT Rate/)
  expect(score('Unable')).toContain('Target unavailable with this build')
  click('Compare with equipped')

  // Multi-hit target made only of W-Engine hits behaves the same way.
  act(() => {
    database.teams.setTargetHits(key, [
      { ref: cannonRef, count: 1, stunned: true },
      { ref: cannonRef, count: 1, stunned: false },
    ])
  })
  await waitFor(() => expect(score('Strong')).toMatch(/Total DMG [\d.]+/))
  expect(score('Strong')).toMatch(/CRIT Rate/)
  expect(score('Unable')).toContain('Target unavailable with this build')
  expect(score('Unable')).not.toMatch(/Total DMG|-100%|vs equipped|CRIT Rate/)
  expect(
    within(row('Unable').closest('[class*="MuiCard-root"]')!).queryByRole(
      'list',
      { name: /Share of each hit/ }
    )
  ).toBeNull()
}, 60000)

it('still shows DMG 0 and key stats when an available target genuinely deals 0 DMG', async () => {
  const { database, better, wengineId } = setup()
  targetTurboVolt(database)
  database.teams.setTargetSettings('Anby', {
    enemyStats: [{ tag: { q: 'res_' }, value: 100 }],
  })
  database.generatedBuildList.saveBuild({
    agent: 'Anby',
    name: 'Zero',
    gear: { discIds: better, wengineId },
  })
  await renderOptimize(database)
  expect(score('Zero')).toMatch(/DMG 0/)
  expect(score('Zero')).toContain('vs equipped (0)')
  expect(score('Zero')).toMatch(/CRIT Rate/)
  expect(score('Zero')).not.toMatch(/unavailable/i)
}, 60000)

it('renames and deletes one build, and empties the slot of a deleted disc', async () => {
  const { database, better, wengineId } = setup()
  targetTurboVolt(database)
  const gear = { discIds: better, wengineId }
  database.optConfigs.newOrSetGeneratedBuildList(database.optConfigs.keys[0], {
    buildDate: 1,
    builds: [{ ...gear, value: 42 }],
  })
  for (const name of ['One', 'Two'])
    database.generatedBuildList.saveBuild({ agent: 'Anby', name, gear })
  await renderOptimize(database)
  const result = screen.getByRole('group', { name: 'Build 1' }).textContent
  click('Rename One')
  await save('First')
  expect(names().sort()).toEqual(['First', 'Two'])

  click('Delete Two')
  const dialog = await screen.findByRole('alertdialog', { name: 'Delete Two?' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  expect(names()).toHaveLength(2)
  click('Delete Two')
  fireEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', {
      name: 'Delete',
    })
  )
  await waitFor(() => expect(names()).toEqual(['First']))
  expect(document.activeElement).toBe(
    screen.getByRole('region', { name: 'Saved builds' })
  )
  expect(screen.getByRole('group', { name: 'Build 1' }).textContent).toBe(
    result
  )
  expect(database.discs.get(better[1])).toBeDefined()

  act(() => {
    database.discs.remove(better[6])
  })
  expect(score('First')).toMatch(/Empty: Disc 6/)
  click('Expand First')
  expect(
    await screen.findByRole('region', { name: 'First details' })
  ).toBeTruthy()
}, 60000)

it('says so if the browser storage is full, and keeps the dialog open', async () => {
  const { database } = setup()
  await renderOptimize(database)
  click('Save equipped gear')
  vi.spyOn(database.storage, 'set').mockImplementation(() => {
    throw Error('full')
  })
  const dialog = within(await screen.findByRole('dialog'))
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
  expect(dialog.getByRole('alert').textContent).toMatch(/Could not save/)
  expect(database.generatedBuildList.size).toBe(0)
  vi.restoreAllMocks()
  await save()
  expect(names()).toEqual(['Equipped gear'])
}, 60000)

it('saves, renames and deletes while Live Import locks the inventory', async () => {
  vi.stubGlobal('origin', 'http://localhost:4200')
  vi.stubGlobal(
    'WebSocket',
    class {
      close() {}
    }
  )
  localStorage.setItem('zzzLiveImportEnabled', 'true')
  const { database } = setup()
  const empty = {
    ...initial.steps.at(-1)!.message,
    agents: [],
    discs: [],
    wengines: [],
  }
  const review = database.liveImport.preview(empty)
  if (typeof review === 'string') throw Error(review)
  expect(database.liveImport.apply(empty, review)).toBe('applied')
  const view = await renderOptimize(database)
  expect(database.canEditInventory()).toBe(false)
  click('Save equipped gear')
  await save('Locked')
  click('Rename Locked')
  await save('Still locked')
  expect(names()).toEqual(['Still locked'])
  click('Equipped Still locked')
  expect(screen.queryByRole('dialog')).toBeNull()
  click('Delete Still locked')
  fireEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', {
      name: 'Delete',
    })
  )
  await waitFor(() => expect(names()).toEqual([]))
  view.unmount()
}, 60000)

const wears = (database: ZzzDatabase, agent: 'Anby' | 'Billy' = 'Anby') => {
  const { equippedDiscs, equippedWengine } = database.chars.get(agent)!
  return { discIds: equippedDiscs, wengineId: equippedWengine }
}

it('equips a build by name, marks the one worn now, and undoes it', async () => {
  const { database, worn, better, wengineId } = setup()
  targetTurboVolt(database)
  for (const [name, discIds] of [
    ['Old', worn],
    ['New', better],
  ] as const)
    database.generatedBuildList.saveBuild({
      agent: 'Anby',
      name,
      gear: { discIds, wengineId },
    })
  await renderOptimize(database)
  expect(list().getByRole('button', { name: 'Equipped Old' })).toBeTruthy()

  click('Equip New')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(wears(database)).toEqual({ discIds: better, wengineId })
  const done = await list().findByText('Equipped New on Anby.')
  expect(done.closest('[role="status"]')).toBeTruthy()
  expect(list().getByRole('button', { name: 'Equipped New' })).toBeTruthy()
  expect(list().getByRole('button', { name: 'Equip Old' })).toBeTruthy()

  click('Undo New on Anby')
  expect(wears(database)).toEqual({ discIds: worn, wengineId })
  expect(list().getByRole('button', { name: 'Equipped Old' })).toBeTruthy()
  expect(list().getByRole('button', { name: 'Equip New' })).toBeTruthy()
  expect(list().queryByText('Equipped New on Anby.')).toBeNull()

  act(() => {
    database.discs.set(worn[4], { location: '' })
  })
  expect(list().getByRole('button', { name: 'Equip Old' })).toBeTruthy()
}, 60000)

it('names the slots that stay empty apart from those that keep their gear', async () => {
  const { database, worn, better } = setup()
  database.discs.set(worn[5], { location: '' })
  database.discs.set(worn[6], { location: '' })
  database.generatedBuildList.saveBuild({
    agent: 'Anby',
    name: 'Part',
    gear: { discIds: { ...better, 4: undefined, 5: undefined, 6: undefined } },
  })
  await renderOptimize(database)
  click('Equip Part')
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getAllByRole('listitem')).toHaveLength(3)
  expect(
    dialog.getByText('Anby will have empty slots: Disc 5, Disc 6')
  ).toBeTruthy()
  expect(
    dialog.getByText(/keep their current gear: Disc 4, W-Engine$/)
  ).toBeTruthy()
}, 60000)

it('reviews pieces of others and the empty slots that keep their gear', async () => {
  const { database, worn, better, wengineId } = setup()
  database.discs.set(better[1], { location: 'Billy' })
  database.generatedBuildList.saveBuild({
    agent: 'Anby',
    name: 'Part',
    gear: { discIds: { ...better, 5: undefined, 6: undefined } },
  })
  await renderOptimize(database)
  const before = database.exportZOOD()
  click('Equip Part')
  const dialog = screen.getByRole('dialog', { name: 'Equip Part on Anby?' })
  expect(dialog.textContent).toMatch(
    /Slot 1.*Lv\. 15.*Worn by Billy.*Lv\. 0.*Goes to Billy/
  )
  expect(dialog.textContent).toMatch(
    /keep their current gear: Disc 5, Disc 6, W-Engine/
  )
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(database.exportZOOD()).toEqual(before)

  click('Equip Part')
  click('Confirm equip')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(wears(database)).toEqual({
    discIds: { ...better, 5: worn[5], 6: worn[6] },
    wengineId,
  })
  expect(wears(database, 'Billy').discIds[1]).toBe(worn[1])
  expect(list().getByRole('button', { name: 'Equipped Part' })).toBeTruthy()

  click('Undo Part on Anby')
  expect(wears(database)).toEqual({ discIds: worn, wengineId })
  expect(wears(database, 'Billy').discIds[1]).toBe(better[1])
}, 60000)

it('compares the target with the gear that a build keeps in its empty slots', async () => {
  const { database, better } = setup()
  targetTurboVolt(database)
  database.generatedBuildList.saveBuild({
    agent: 'Anby',
    name: 'Part',
    gear: { discIds: { ...better, 5: undefined, 6: undefined } },
  })
  await renderOptimize(database)
  const saved = database.storage.entries
  click('Equip Part')
  const values = () =>
    within(screen.getByRole('dialog'))
      .getByRole('group', { name: 'Anby' })
      .textContent!.match(/Before([\d.]+)After([\d.]+)Change\+[\d.]+%$/)
  await waitFor(() => expect(values()).toBeTruthy(), { timeout: 10000 })
  const [, before, after] = values()!
  expect(database.storage.entries).toEqual(saved)
  click('Confirm equip')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  fireEvent.click(screen.getByRole('tab', { name: 'Setup' }))
  const tile = await screen.findByRole('group', {
    name: 'Target with equipped gear',
  })
  expect(within(tile).getByText(after)).toBeTruthy()
  expect(within(tile).queryByText(before)).toBeNull()
}, 60000)

it('lists the swaps of a saved build while Live Import is on, also after its row changes', async () => {
  const { database, better, worn } = setup()
  // Live Import doesn't accept Lv. 15 discs with three substats.
  for (const id of Object.values(better))
    database.discs.set(id, {
      substats: [
        { key: 'pen', upgrades: 1 },
        { key: 'def_', upgrades: 1 },
        { key: 'crit_dmg_', upgrades: 5 },
        { key: 'anomProf', upgrades: 1 },
      ],
    })
  database.discs.set(better[1], { location: 'Billy' })
  database.generatedBuildList.saveBuild({
    agent: 'Anby',
    name: 'Part',
    gear: { discIds: { ...better, 4: undefined, 5: undefined, 6: undefined } },
  })
  const game = await linkGame(database)
  await renderOptimize(database)
  game.connect()
  click('Show swaps for Part')
  const dialog = within(
    screen.getByRole('dialog', { name: 'Swaps for Part on Anby' })
  )
  const texts = () =>
    dialog.getAllByRole('listitem').map((item) => item.textContent)
  expect(texts()).toHaveLength(3)
  expect(texts()[0]).toMatch(/Worn by Billy.*Goes to Billy/)
  expect(dialog.getByText(/keep their current gear: Disc 4/)).toBeTruthy()

  // This empties the slot in the saved build itself.
  game.sync({ [better[1]]: null })
  expect(texts()[0]).toMatch(/Slot 1.*No longer in the game/)
  game.sync({
    [better[2]]: { location: 'Anby' },
    [worn[2]]: { location: '' },
  })
  expect(texts()).toHaveLength(3)
  expect(texts()[1]).toMatch(/Done/)
  expect(
    dialog.getAllByRole('status').map(({ textContent }) => textContent)
  ).toContain('1 of 3 swaps made. 1 piece is no longer in the game.')

  fireEvent.click(dialog.getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  click('Show swaps for Part')
  expect(
    within(screen.getByRole('dialog')).getAllByRole('listitem')
  ).toHaveLength(1)
}, 60000)

it('moves nothing if a piece disappears during the review, and says when none is left', async () => {
  const { database, worn, better, wengineId } = setup()
  database.generatedBuildList.saveBuild({
    agent: 'Anby',
    name: 'Mine',
    gear: { discIds: { ...better, 5: undefined, 6: undefined } },
  })
  await renderOptimize(database)
  click('Equip Mine')
  act(() => {
    database.discs.remove(better[1])
  })
  click('Confirm equip')
  const alert = (await screen.findByRole('alert')).textContent
  expect(alert).toMatch(/changed or is missing.*Nothing was moved/)
  expect(alert).not.toMatch(/Optimize|search/i)
  expect(wears(database)).toEqual({ discIds: worn, wengineId })

  act(() => {
    for (const slot of ['2', '3', '4'] as const)
      database.discs.remove(better[slot])
  })
  expect(score('Mine')).toMatch(/no pieces left.*can’t be equipped/)
  expect(list().queryByRole('button', { name: /^Equip/ })).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
}, 60000)

it('saves the gear that a result replaces, to equip again after leaving the page', async () => {
  const { database, worn, better, wengineId } = setup()
  targetTurboVolt(database)
  database.optConfigs.newOrSetGeneratedBuildList(database.optConfigs.keys[0], {
    buildDate: 1,
    builds: [{ discIds: better, wengineId, value: 42 }],
  })
  const view = await renderOptimize(database)
  expect(names()).toEqual([])
  const write = database.storage.set.bind(database.storage)
  const full = vi.spyOn(database.storage, 'set')
  full.mockImplementation(() => {
    throw Error('full')
  })
  const equip = () => {
    click('Review build 1')
    click('Confirm equip')
  }
  equip()
  expect((await screen.findByRole('alert')).textContent).toMatch(
    /Your equipment is unchanged/
  )
  expect(wears(database)).toEqual({ discIds: worn, wengineId })
  expect(names()).toEqual([])
  full.mockImplementation(write)
  equip()
  await waitFor(() => expect(names()).toHaveLength(1))
  view.unmount()

  const reopened = new ZzzDatabase(1, database.storage)
  await renderOptimize(reopened)
  const [before] = names()
  const [{ savedDate }] = reopened.generatedBuildList.savedBuilds('Anby')
  const date = new Date(savedDate).toLocaleString()
  expect(before).toBe(`Before (${date})`)
  expect(score(before!)).toContain(before)
  expect(list().getByText(/last 5 .*Rename/)).toBeTruthy()
  click(`Compare the other builds with ${before}`)
  expect(screen.getByText(`Comparing with ${before}.`)).toBeTruthy()
  click(`Equip ${before}`)
  expect(wears(reopened)).toEqual({ discIds: worn, wengineId })
  expect(await list().findByText(`Equipped ${before} on Anby.`)).toBeTruthy()
  expect(names()).toHaveLength(2)
}, 60000)

it('keeps a copy for good once its suggested name is confirmed', async () => {
  const { database, better, wengineId } = setup()
  database.generatedBuildList.saveBuild({
    agent: 'Anby',
    name: 'New',
    gear: { discIds: better, wengineId },
  })
  await renderOptimize(database)
  click('Equip New')
  const before = names().find((name) => name !== 'New')!
  click(`Rename ${before}`)
  await save()
  expect(names().sort()).toEqual([before, 'New'])
  expect(score(before)).toMatch(/Saved: /)
  expect(list().queryByText(/last 5/)).toBeNull()
}, 60000)
