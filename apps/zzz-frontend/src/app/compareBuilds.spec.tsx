import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import { type BuildGear, initialWengine } from '@genshin-optimizer/zzz/db'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import { renderOptimize, setupAnby, targetTurboVolt } from './optimizeTestUtils'

// The first render imports Anby's sheets and the Optimize panel.
beforeAll(async () => {
  const { unmount } = await renderOptimize(setupAnby({}).database)
  unmount()
}, 30000)

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** Anby wears level 0 discs. Levels 12 and 15 are in the inventory. */
function setup() {
  const { database, configId } = setupAnby({
    levelLow: 0,
    optWengine: true,
    useEquipped: true,
    useEquippedWengine: true,
  })
  targetTurboVolt(database)
  const wengineId = database.wengines.new({
    ...initialWengine('DemaraBatteryMarkII'),
    location: 'Anby',
  })
  const addGear = (level: number, location: 'Anby' | ''): BuildGear => ({
    wengineId,
    discIds: objKeyMap(allDiscSlotKeys, (slotKey) =>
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
    ),
  })
  const worn = addGear(0, 'Anby')
  const good = addGear(12, '')
  const best = addGear(15, '')
  /** Results of an older search. Their scores fit no target of today. */
  const setResults = (...gear: BuildGear[]) =>
    database.optConfigs.newOrSetGeneratedBuildList(configId, {
      buildDate: 1,
      builds: gear.map((gear, i) => ({ ...gear, value: 7 - i })),
    })
  const save = (name: string, gear: BuildGear) =>
    database.generatedBuildList.saveBuild({ agent: 'Anby', name, gear })
  return { database, configId, worn, good, best, setResults, save }
}

const row = (name: string) => screen.getByRole('group', { name })
const text = (name: string) => row(name).textContent!
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }))
const compareWith = (name: string) =>
  click(`Compare the other builds with ${name}`)
/** What the row scores now, and its change from the baseline's score. */
function comparison(name: string, baseline: string) {
  const [, value, change, base] =
    text(name).match(
      new RegExp(
        `(?:DMG|HP) ([\\d.]+)([+-]?[\\d.]+)% vs ${baseline} \\(([\\d.]+)\\)`
      )
    ) ?? []
  expect(value, text(name)).toBeDefined()
  return { value: Number(value), change: Number(change), base: Number(base) }
}
const percent = (value: number, base: number) => (value / base - 1) * 100

it('compares older results and saved builds both ways, with the target of now', async () => {
  const { database, good, best, setResults, save } = setup()
  setResults(best, good)
  save('Good', good)
  save('Best', best)
  await renderOptimize(database)

  const check = () => {
    compareWith('Good')
    const saved = comparison('Best', 'Good')
    const result = comparison('Build 1', 'Good')
    expect(result).toEqual(saved)
    expect(saved.value).toBeGreaterThan(saved.base)
    expect(saved.change).toBeCloseTo(percent(saved.value, saved.base), 0)
    expect(comparison('Build 2', 'Good')).toEqual({
      value: saved.base,
      change: 0,
      base: saved.base,
    })
    expect(text('Build 1')).toMatch(/All slots changed/)
    expect(text('Build 2')).toMatch(/No slot changes/)
    expect(text('Good')).not.toMatch(/vs |slot changes|slots changed/i)

    compareWith('build 1')
    expect(comparison('Best', 'build 1')).toMatchObject({ change: 0 })
    const back = comparison('Good', 'build 1')
    expect(back).toMatchObject({ value: saved.base, base: saved.value })
    expect(back.change).toBeCloseTo(percent(saved.base, saved.value), 0)
    expect(text('Good')).toMatch(/All slots changed/)
    return saved
  }
  const damage = check()
  // Results of one search still compare the scores of that search.
  expect(text('Build 2')).toMatch(/-14.3% vs build 1/)
  act(() => {
    database.teams.setTargetHit('Anby', {
      sheet: 'stat',
      name: 'hp',
      dim: 'final',
    })
  })
  expect(check().value).not.toBe(damage.value)
}, 60000)

it('keeps a saved build as the baseline through a search, and a result only until then', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database, configId, best, setResults, save } = setup()
  setResults(best)
  save('Mine', best)
  await renderOptimize(database)
  const results = database.optConfigs.get(configId)!.generatedBuildListId!
  const search = async () => {
    const run = database.generatedBuildList.get(results)
    click(/^optimize$/i)
    await waitFor(
      () => expect(database.generatedBuildList.get(results)).not.toBe(run),
      { timeout: 10000 }
    )
  }
  compareWith('build 1')
  expect(screen.getByText('Comparing with build 1.')).toBeTruthy()
  compareWith('Mine')
  expect(screen.getByText('Comparing with Mine.')).toBeTruthy()
  expect(screen.queryByText('Comparing with build 1.')).toBeNull()

  await search()
  await waitFor(() => expect(text('Build 1')).not.toMatch(/Now:/))
  expect(screen.getByText('Comparing with Mine.')).toBeTruthy()
  // The search finds the saved gear, which is the best there is.
  expect(text('Build 1')).toMatch(/0% vs Mine \([\d.]+\)/)
  expect(text('Build 2')).toMatch(/-[\d.]+% vs Mine \([\d.]+\)/)

  compareWith('build 2')
  expect(text('Mine')).toMatch(/\+[\d.]+% vs build 2/)
  await search()
  await waitFor(() => expect(text('Mine')).toMatch(/vs equipped/))
  expect(screen.queryByText(/^Comparing with/)).toBeNull()
}, 60000)

it('returns to the equipped gear once the baseline is deleted, or by keyboard', async () => {
  const { database, good, best, setResults, save } = setup()
  setResults(best)
  save('Mine', good)
  await renderOptimize(database)
  compareWith('Mine')
  const back = screen.getByRole('button', { name: 'Compare with equipped' })
  act(() => back.focus())
  fireEvent.click(back)
  expect(screen.queryByText(/^Comparing with/)).toBeNull()
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Compare the other builds with Mine' })
  )
  compareWith('Mine')
  click('Delete Mine')
  fireEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', {
      name: 'Delete',
    })
  )
  expect(screen.queryByText(/^Comparing with/)).toBeNull()
  expect(text('Build 1')).toMatch(/All slots changed/)
  // It can get the ID of the deleted build, but it isn't that build.
  act(() => {
    save('Another', best)
  })
  expect(screen.queryByText(/^Comparing with/)).toBeNull()
  expect(text('Another')).toMatch(/vs equipped/)
}, 60000)

it('follows a baseline that is renamed or loses a piece, but not to another Agent', async () => {
  const { database, good, best, setResults, save } = setup()
  setResults(good)
  save('Mine', best)
  save('Twin', best)
  await renderOptimize(database)
  compareWith('Mine')
  click('Expand build 1')
  const details = within(
    await screen.findByRole('region', { name: 'Build 1 details' })
  )
  expect(
    details.getByRole('list', { name: 'Changed stats vs Mine' })
  ).toBeTruthy()
  click('Rename Mine')
  const dialog = within(await screen.findByRole('dialog'))
  fireEvent.change(dialog.getByRole('textbox', { name: 'Name' }), {
    target: { value: 'Boss' },
  })
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.getByText('Comparing with Boss.')).toBeTruthy()
  expect(
    details.getByRole('list', { name: 'Changed stats vs Boss' })
  ).toBeTruthy()

  const before = comparison('Build 1', 'Boss')
  act(() => {
    save('Whole', { ...best, wengineId: undefined })
  })
  act(() => {
    database.discs.remove(best.discIds[4]!)
  })
  expect(text('Boss')).toMatch(/Empty: Disc 4/)
  const after = comparison('Build 1', 'Boss')
  expect(after.base).toBeLessThan(before.base)
  expect(after.value).toBe(before.value)
  expect(comparison('Twin', 'Boss').change).toBe(0)
  expect(text('Whole')).toMatch(/W-Engine changed.*No slot changes/)

  database.chars.getOrCreate('Billy')
  act(() => database.dbMeta.set({ optCharKey: 'Billy' }))
  await waitFor(() => expect(screen.queryByText(/^Comparing with/)).toBeNull())
  act(() => database.dbMeta.set({ optCharKey: 'Anby' }))
  fireEvent.click(await screen.findByRole('tab', { name: /Optimize & Builds/ }))
  await waitFor(() => expect(text('Build 1')).toMatch(/Changed|slots changed/))
  expect(screen.queryByText(/^Comparing with/)).toBeNull()
}, 60000)
