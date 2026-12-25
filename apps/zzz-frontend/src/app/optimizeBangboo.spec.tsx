import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import { initialWengine, type ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  calculateSetup,
  readAgentSetup,
} from '@genshin-optimizer/zzz/formula-ui'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import {
  addDisc,
  linkGame,
  renderOptimize,
  setupAnby,
  targetTurboVolt,
} from './optimizeTestUtils'

afterEach(() => vi.unstubAllGlobals())

const wait = { timeout: 10_000 }

function setup() {
  const { database, configId } = setupAnby({
    optWengine: true,
    levelLow: 0,
    allowRainbow: true,
  })
  database.chars.getOrCreate('Nicole')
  database.teams.setTeammate('Anby', 'Nicole', 0)
  targetTurboVolt(database)
  database.wengines.new(initialWengine('DemaraBatteryMarkII'))
  for (const slotKey of allDiscSlotKeys) addDisc(database, slotKey)
  const results = () =>
    database.generatedBuildList.results(
      database.optConfigs.get(configId)?.generatedBuildListId
    )
  return { database, results }
}

const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }))
const openTab = (name: string) =>
  fireEvent.click(screen.getByRole('tab', { name }))
const assumed = () =>
  within(screen.getByRole('group', { name: 'Search assumes' }))
const previous = () => screen.queryByText(/previous search/i)?.textContent

async function search(database: ZzzDatabase) {
  const saved = vi.fn()
  const stop = database.generatedBuildList.followAny(saved)
  click('Optimize')
  await waitFor(() => expect(saved).toHaveBeenCalled(), wait)
  stop()
  await screen.findByText('1 build found', undefined, wait)
}

async function chooseBangboo(name: string, effect: RegExp) {
  click('Add Bangboo')
  const picker = within(
    await screen.findByRole('dialog', { name: 'Choose Bangboo' })
  )
  fireEvent.click(picker.getByRole('button', { name }))
  return screen.findByRole('button', { name: effect }, wait)
}
const chooseSnap = () => chooseBangboo('Snap', /Dodge Counter.*Anby/)

it('searches with the effect of the Bangboo, and says what a search assumed about it', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database, results } = setup()
  await renderOptimize(database)
  await search(database)
  const [{ value }] = results()!.builds
  expect(assumed().queryByRole('button', { name: /Bangboo/ })).toBeNull()

  openTab('Setup')
  const effect = await chooseSnap()
  openTab('Optimize & Builds')
  // The search from before had no Bangboo, so there is none to name.
  expect(previous()).toMatch(/0 conditionals on/)
  expect(previous()).not.toMatch(/Bangboo/)
  assumed().getByRole('button', { name: 'Bangboo: Snap, effect off' })

  openTab('Setup')
  fireEvent.click(effect)
  openTab('Optimize & Builds')
  await search(database)
  assumed().getByRole('button', { name: 'Bangboo: Snap' })
  expect(previous()).toBeUndefined()
  expect(results()!.builds[0].value / value).toBeCloseTo(1.1, 5)

  // It opens the slot, where another level gives other results.
  Element.prototype.scrollIntoView ??= () => {}
  fireEvent.click(assumed().getByRole('button', { name: 'Bangboo: Snap' }))
  const level = await screen.findByRole('textbox', {
    name: 'Active Skill level',
  })
  fireEvent.change(level, { target: { value: 1 } })
  fireEvent.blur(level)
  openTab('Optimize & Builds')
  expect(previous()).toMatch(/0 conditionals on · Bangboo: Snap · /)
}, 60_000)

it('searches with Knightboo only while its condition is met', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database, results } = setup()
  await renderOptimize(database)
  openTab('Setup')
  fireEvent.click(await chooseBangboo('Knightboo', /Knight.s Star.*Anby/))
  openTab('Optimize & Builds')
  await search(database)
  assumed().getByRole('button', { name: 'Bangboo: Knightboo' })
  const [{ value }] = results()!.builds
  /** The value of the target for the best build, as the page calculates it */
  const expected = () => {
    const [{ wengineId, discIds }] = results()!.builds
    const squad = readAgentSetup(database, 'Anby')!
    const { character } = squad.agent
    const wengine = database.wengines.get(wengineId)
    const discs = Object.values(discIds).flatMap(
      (id) => database.discs.get(id) ?? []
    )
    return calculateSetup({ ...squad, agent: { character, wengine, discs } })
      .value!
  }
  expect(value).toBeCloseTo(expected(), 5)

  // Ben is no Support Agent, so the switch does nothing.
  await act(async () => {
    database.chars.getOrCreate('Ben')
    database.teams.setTeammate('Anby', 'Ben', 0)
  })
  await waitFor(() =>
    assumed().getByRole('button', { name: 'Bangboo: Knightboo, effect off' })
  )
  await search(database)
  const [{ value: without }] = results()!.builds
  expect(without).toBeLessThan(value)
  expect(without).toBeCloseTo(expected(), 5)
}, 60_000)

it('keeps the Bangboo when Live Import reports the game', async () => {
  const { database } = setup()
  const game = await linkGame(database)
  await renderOptimize(database, false)
  fireEvent.click(await chooseSnap())
  const { bangboo } = database.teams.get('Anby')!
  expect(bangboo?.key).toBe('Snap')
  game.connect()
  await act(async () => {
    game.sync({})
  })
  expect(database.teams.get('Anby')!.bangboo).toEqual(bangboo)
  screen.getByText('Live Import doesn’t import your Bangboo. Choose it here.')
  screen.getByRole('button', { name: /Dodge Counter.*Anby/, pressed: true })
}, 60_000)
