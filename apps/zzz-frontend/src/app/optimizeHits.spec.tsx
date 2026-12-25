import type { DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import {
  getTeamTarget,
  initialWengine,
  type TargetHit,
  ZzzDatabase,
  importZOOD,
} from '@genshin-optimizer/zzz/db'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import {
  addDisc,
  openBuildsTab,
  renderOptimize,
  setupAnby,
  setupRemielle,
} from './optimizeTestUtils'

// The first render imports Anby's sheets and the Optimize panel. On a busy
// machine that takes seconds, so keep it out of the first test's time limit.
beforeAll(async () => {
  const { unmount } = await renderOptimize(setupAnby({}).database)
  unmount()
}, 30000)

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const hit = (name: string, count = 1, dim = 'standardDmg') =>
  ({ ref: { sheet: 'Anby', name, dim }, count }) as TargetHit
const turboVolt = hit('BasicAttackTurboVolt_0', 12)
const chain = hit('ChainAttackElectroEngine_0', 1.5)
const anomaly = hit('anomalyDmgInst', 3, 'anomalyDmg')
/** Only an Attack Agent with this W-Engine has it. */
const cannon = {
  ref: { sheet: 'CannonRotor', name: 'damage', dim: 'standardDmg' },
  count: 2,
} as TargetHit

const stunned = {
  sheet: 'enemy',
  src: 'Anby',
  dst: null,
  condKey: 'isStunned',
  condValue: 1,
} as const
const settings = {
  critMode: 'crit' as const,
  conditionals: [stunned],
  bonusStats: [
    { tag: { q: 'atk', qt: 'combat' } as const, value: 250, disabled: false },
  ],
  enemyStats: [{ tag: { q: 'resRed_' } as const, value: 15 }],
}

function setup(...hits: TargetHit[]) {
  const { database, configId } = setupAnby({
    optWengine: true,
    useEquipped: true,
    useEquippedWengine: true,
  })
  database.teams.setTargetSettings('Anby', settings)
  if (hits.length) database.teams.setTargetHits('Anby', hits)
  return { database, configId }
}
const target = (database: ZzzDatabase) =>
  getTeamTarget(database.teams.get('Anby')!)
const saved = (database: ZzzDatabase) =>
  target(database).hits.map(({ ref, count }) => [ref.name, count])

const button = (name: string | RegExp) =>
  screen.getByRole<HTMLButtonElement>('button', { name })
const click = (name: string | RegExp) => fireEvent.click(button(name))
async function openList(name: 'Add hits' | 'Edit hits') {
  click(name)
  return within(await screen.findByRole('dialog', { name: 'Target hits' }))
}
type List = Awaited<ReturnType<typeof openList>>
const rows = (list: List) =>
  within(list.getByRole('list', { name: 'Hits' })).getAllByRole('listitem')
/** Chooses the first match of a search with the keyboard. */
async function add(list: List, query: string) {
  fireEvent.click(list.getByRole('button', { name: 'Add a hit' }))
  const search = await list.findByRole('combobox', { name: 'Search targets' })
  expect(document.activeElement).toBe(search)
  fireEvent.change(search, { target: { value: query } })
  await waitFor(() => {
    fireEvent.keyDown(search, { key: 'Enter' })
    expect(list.queryByRole('combobox', { name: 'Search targets' })).toBeNull()
  })
}
const count = (list: List, number: number) =>
  list.getByRole<HTMLInputElement>('textbox', {
    name: `Count of hit ${number}`,
  })
function setCount(field: HTMLInputElement, value: string) {
  field.focus()
  fireEvent.change(field, { target: { value } })
  fireEvent.keyDown(field, { key: 'Enter' })
}
const equippedTotal = () =>
  screen
    .getByRole('group', { name: 'Target with equipped gear', hidden: true })
    .querySelector('strong[class*="MuiTypography-root"]:not(li *)')!.textContent

it('starts a list with the recommended target or a chosen hit, and keeps the shared settings', async () => {
  const { database } = setup()
  // Anby's recommended target is Daze.
  await renderOptimize(database, false)
  const list = await openList('Add hits')
  expect(rows(list)).toHaveLength(1)
  expect(list.queryByRole('textbox')).toBeNull()
  // Switching it to DMG chooses it, and then it can be combined.
  expect(
    list.getByRole<HTMLButtonElement>('button', { name: 'Add a hit' }).disabled
  ).toBe(true)
  expect(list.getByText(/This target isn’t DMG/)).toBeTruthy()
  fireEvent.click(list.getByRole('button', { name: 'DMG' }))
  expect(list.queryByText(/This target isn’t DMG/)).toBeNull()

  await add(list, 'turbo volt 1st')
  expect(rows(list)).toHaveLength(2)
  expect(document.activeElement).toBe(count(list, 2))
  setCount(count(list, 2), '12,5')
  expect(list.getAllByRole('status').at(-1)!.textContent).toBe(
    'Added as hit 2.'
  )
  expect(saved(database)).toEqual([
    ['EXSpecialAttackLightningBolt_0', 1],
    ['BasicAttackTurboVolt_0', 12.5],
  ])
  expect(target(database).settings).toEqual(settings)
}, 20000)

it('edits counts and order, and keeps the focus on the control that was used', async () => {
  const { database } = setup(turboVolt, chain, anomaly)
  await renderOptimize(database, false)
  const list = await openList('Edit hits')
  const total = equippedTotal()
  const control = (name: string) =>
    list.getByRole<HTMLButtonElement>('button', { name })
  const use = (name: string) => {
    control(name).focus()
    fireEvent.click(control(name))
  }
  const message = () => list.getAllByRole('status').at(-1)!.textContent

  use('Move hit 3 up')
  expect(message()).toBe('Moved to place 2 of 3.')
  expect(document.activeElement).toBe(control('Move hit 2 up'))
  use('Move hit 2 up')
  // The first place can't go up, so its other direction gets the focus.
  expect(document.activeElement).toBe(control('Move hit 1 down'))
  expect(control('Move hit 1 up').disabled).toBe(true)
  expect(control('Move hit 3 down').disabled).toBe(true)
  expect(saved(database)).toEqual([
    ['anomalyDmgInst', 3],
    ['BasicAttackTurboVolt_0', 12],
    ['ChainAttackElectroEngine_0', 1.5],
  ])
  expect(target(database).settings).toEqual(settings)
  // Another order has the same total.
  expect(equippedTotal()).toBe(total)

  const field = count(list, 2)
  for (const nonsense of ['0', '', '-3', 'many']) {
    setCount(field, nonsense)
    expect(field.value).toBe('12')
  }
  setCount(field, '20')
  expect(saved(database)[1]).toEqual(['BasicAttackTurboVolt_0', 20])
  expect(equippedTotal()).not.toBe(total)

  use('Remove hit 1')
  expect(message()).toBe('Removed hit 1.')
  expect(document.activeElement).toBe(control('Remove hit 1'))
  expect(target(database).settings).toEqual(settings)
  use('Remove hit 2')
  // One hit has no count to show, and nothing to order.
  expect(document.activeElement).toBe(control('Add a hit'))
  expect(list.queryByRole('textbox')).toBeNull()
  expect(list.queryByRole('button', { name: /^(Move|Remove)/ })).toBeNull()
  expect(saved(database)).toEqual([['BasicAttackTurboVolt_0', 20]])
}, 20000)

it('says why an eleventh hit, or one that isn’t DMG, can’t be added', async () => {
  const { database } = setup(...Array(9).fill(turboVolt))
  await renderOptimize(database, false)
  const list = await openList('Edit hits')
  fireEvent.click(list.getByRole('button', { name: 'Add a hit' }))
  expect(await list.findByText(/Only DMG can be added up/)).toBeTruthy()
  const options = within(await list.findByRole('listbox')).getAllByRole(
    'option',
    { hidden: true }
  )
  expect(options.length).toBeGreaterThan(10)
  for (const { textContent } of options)
    expect(textContent).not.toMatch(/Daze|Anom$|Energy Regen/)
  const category = list.getByRole('combobox', { name: 'Target category' })
  expect(within(category).queryByRole('option', { name: 'Stats' })).toBeNull()
  // Escape only closes the picker.
  fireEvent.keyDown(list.getByRole('combobox', { name: 'Search targets' }), {
    key: 'Escape',
  })
  const addButton = list.getByRole<HTMLButtonElement>('button', {
    name: 'Add a hit',
  })
  expect(document.activeElement).toBe(addButton)
  expect(rows(list)).toHaveLength(9)

  await add(list, 'electro engine')
  expect(rows(list)).toHaveLength(10)
  const full = list.getByRole<HTMLButtonElement>('button', {
    name: 'Add a hit',
  })
  expect(full.disabled).toBe(true)
  const reason = document.getElementById(full.getAttribute('aria-describedby')!)
  expect(reason!.textContent).toMatch(/up to 10 hits/)
  expect(reason!.getAttribute('aria-live')).toBe('polite')
}, 20000)

it('has the same total in the tile, results and saved builds before and after equipping, a reload and a backup', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database, configId } = setup(turboVolt, chain, anomaly)
  database.optConfigs.set(configId, { levelLow: 0, maxBuildsToShow: 3 })
  database.wengines.new({
    ...initialWengine('DemaraBatteryMarkII'),
    location: 'Anby',
  })
  for (const slot of allDiscSlotKeys)
    for (const [i, key] of (['atk', 'crit_', 'anomProf'] as const).entries())
      addDisc(database, slot as DiscSlotKey, {
        setKey: Number(slot) > 4 ? 'ThunderMetal' : 'WoodpeckerElectro',
        level: 15,
        substats: [
          { key: 'pen', upgrades: 1 },
          { key, upgrades: 2 + (Number(slot) % 2) },
          { key: 'crit_dmg_', upgrades: 1 + i },
        ].filter(({ key }) => key !== 'atk' || slot !== '2') as never,
      })
  const view = await renderOptimize(database)
  expect(screen.getByText(/can take longer to search than one/)).toBeTruthy()
  click('Optimize')
  await screen.findByText('3 builds found', undefined, { timeout: 15000 })

  const list = database.generatedBuildList.values[0]
  expect(list.hits).toEqual([turboVolt, chain, anomaly])
  expect(list.targetLabel).toMatch(
    /^Basic Attack: Turbo Volt.*× 12 \+ .*× 1\.5 \+ .*× 3$/
  )
  const score = (text: string) => text.match(/Total DMG\s*([\d,.]+)/)?.[1]
  const [first] = screen.getAllByText(/^Build 1: Total DMG/)
  const best = score(first.textContent!)
  expect(best).toBeTruthy()

  click('Save build 1')
  fireEvent.click(await screen.findByRole('button', { name: 'Save' }))
  const from = await screen.findByText(/From a search:.*Total DMG/)
  expect(from.textContent).toContain(list.targetLabel)

  click('Equip build 1')
  await screen.findByText(/Equipped build 1 on Anby/)
  // A hidden tab keeps its last values, so look at the tile on Setup itself.
  fireEvent.click(screen.getByRole('tab', { name: 'Setup' }))
  await waitFor(() => expect(equippedTotal()).toBe(best))
  await openBuildsTab(screen.getByRole('tab', { name: 'Optimize & Builds' }))
  const savedScores = screen.getAllByText(/^Total DMG/)
  expect(savedScores.map(({ textContent }) => textContent)).toContain(
    `Total DMG ${best}`
  )

  // Its results are of an earlier search once the total can be another one.
  expect(screen.queryByText(/From a previous search/)).toBeNull()
  const { hits } = target(database)
  const change = (next: TargetHit[]) =>
    act(async () => {
      database.teams.setTargetHits('Anby', next)
    })
  await change([...hits].reverse())
  expect(screen.queryByText(/From a previous search/)).toBeNull()
  await change([{ ...hits[0], count: 13 }, ...hits.slice(1)])
  expect(screen.getByText(/From a previous search/).textContent).toContain(
    `${list.targetLabel} · Total DMG · Hit mode: Crit Hit`
  )
  view.unmount()

  const reloaded = new ZzzDatabase(1, database.storage, validation)
  const { storage } = setupAnby({}).database
  const restored = new ZzzDatabase(1, storage, validation)
  importZOOD(
    restored,
    JSON.parse(JSON.stringify(database.exportZOOD())),
    false,
    false
  )
  for (const other of [reloaded, restored]) {
    expect(saved(other)).toEqual([
      ['BasicAttackTurboVolt_0', 13],
      ['ChainAttackElectroEngine_0', 1.5],
      ['anomalyDmgInst', 3],
    ])
    expect(target(other).settings).toEqual(settings)
    expect(
      other.generatedBuildList.values.filter(({ hits }) => hits)
    ).toMatchObject([{ hits: list.hits }, { hits: list.hits }])
  }
}, 30000)

it('names the hits that add nothing, and searches while any other is available', async () => {
  const { database } = setup(turboVolt, cannon)
  await renderOptimize(database)
  const warning = screen
    .getAllByRole('alert')
    .find(({ textContent }) => /unavailable/.test(textContent!))!
  expect(warning.textContent).toMatch(/^This hit is unavailable/)
  expect(within(warning).getAllByRole('listitem')).toHaveLength(1)
  expect(button(/^1 hit adds nothing Target/).textContent).toContain(
    '+1 more hit'
  )
  expect(screen.queryByText(/This target is unavailable/)).toBeNull()

  // Without any available hit, a search can't start.
  await act(async () => {
    database.teams.setTargetHits('Anby', [cannon, { ...cannon, count: 1 }])
  })
  expect(screen.getByText(/This target is unavailable/)).toBeTruthy()
  expect(button('Optimize').disabled).toBe(true)
}, 20000)

it('says how many saved hits no longer exist, until they are removed', async () => {
  const { database } = setup(turboVolt, chain, anomaly)
  const team = database.storage.get('zzz_team_Anby')
  team.frames[0].ref.name = 'NotARealFormula_0'
  database.storage.set('zzz_team_Anby', team)
  const reloaded = new ZzzDatabase(1, database.storage, validation)
  await renderOptimize(reloaded)
  expect(screen.getByText(/1 saved hit no longer exists/)).toBeTruthy()
  click('Remove it')
  expect(screen.queryByText(/no longer exists/)).toBeNull()
  expect(saved(reloaded)).toEqual([
    ['ChainAttackElectroEngine_0', 1.5],
    ['anomalyDmgInst', 3],
  ])
  expect(target(reloaded).settings).toEqual(settings)
}, 20000)

it('counts an old combined Abloom hit without an equivalent as missing', async () => {
  const { database } = setup(turboVolt, chain, anomaly)
  const team = database.storage.get('zzz_team_Anby')
  const combined = { sheet: 'Anby', name: 'abloomDmgInst', dim: 'anomalyDmg' }
  team.frames[1].ref = combined
  database.storage.set('zzz_team_Anby', team)
  const reloaded = new ZzzDatabase(1, database.storage, validation)
  await renderOptimize(reloaded)
  expect(screen.getByText(/1 saved hit no longer exists/)).toBeTruthy()
  // It stays until the player agrees or edits the list.
  expect(saved(reloaded)).toHaveLength(3)
  const list = await openList('Edit hits')
  setCount(count(list, 2), '4')
  expect(saved(reloaded)).toEqual([
    ['BasicAttackTurboVolt_0', 12],
    ['anomalyDmgInst', 4],
  ])
  expect(screen.queryByText(/no longer exists/)).toBeNull()
}, 20000)

it('corrects an old combined Abloom hit without losing one that no longer exists', async () => {
  const { database } = setup(turboVolt, chain, anomaly)
  database.chars.getOrCreate('Phoenix')
  database.teams.setTeammate('Anby', 'Phoenix', 0)
  database.teams.setConditional(
    'Anby',
    'Phoenix',
    'basicAbloom',
    'Phoenix',
    null,
    1
  )
  const team = database.storage.get('zzz_team_Anby')
  team.frames[1].ref.name = 'Gone_0'
  team.frames[2].ref = { ...anomaly.ref, name: 'abloomDmgInst' }
  database.storage.set('zzz_team_Anby', team)
  const reloaded = new ZzzDatabase(1, database.storage, validation)
  await renderOptimize(reloaded)
  // Nothing is saved, so the player still finds out about the other hit.
  expect(reloaded.teams.get('Anby')!.frames).toHaveLength(3)
  expect(screen.getByText(/1 saved hit no longer exists/)).toBeTruthy()
  click('Remove it')
  expect(screen.queryByText(/no longer exists/)).toBeNull()
  expect(saved(reloaded)).toEqual([
    ['BasicAttackTurboVolt_0', 12],
    ['basicAbloomDmg', 3],
  ])
}, 20000)

it('shows the source of an unavailable Perfect Pitch Abloom once', async () => {
  const { database } = setup()
  for (const key of ['Aria', 'Anby'] as const) database.chars.getOrCreate(key)
  database.dbMeta.set({ optCharKey: 'Aria' })
  database.teams.getOrCreate('Aria')
  // Either of the two can be the source, so the player has to choose one.
  database.teams.setTeammate('Aria', 'Anby', 0)
  const ariaHit = (name: string, dim: string) =>
    ({ ref: { sheet: 'Aria', name, dim }, count: 1 }) as TargetHit
  database.teams.setTargetHits('Aria', [
    ariaHit('anomalyDmgInst', 'anomalyDmg'),
    ariaHit('perfectPitchAbloomDmg', 'derivedDmg'),
  ])
  await renderOptimize(database)
  const sources = () =>
    screen.getAllByRole('combobox', { name: 'Perfect Pitch Abloom source' })
  expect(screen.getByText(/^This hit is unavailable/)).toBeTruthy()
  expect(sources()).toHaveLength(1)
  // It stays once the hit is available.
  const [source] = sources()
  const aria = within(source).getByRole<HTMLOptionElement>('option', {
    name: 'Aria',
  })
  fireEvent.change(source, { target: { value: aria.value } })
  expect(screen.queryByText(/^This hit is unavailable/)).toBeNull()
  expect(sources()).toHaveLength(1)
}, 20000)

it('shows the source of an unavailable ordinary Luminize once, also while a search needs more', async () => {
  const { database } = setupRemielle()
  const remielleHit = (name: string, dim: string) =>
    ({ ref: { sheet: 'Remielle', name, dim }, count: 1 }) as TargetHit
  // Jane or Yanagi can be the source, so the player has to choose one.
  database.teams.setTargetHits('Remielle', [
    remielleHit('standardDmgInst', 'standardDmg'),
    remielleHit('assist_luminize_dmg', 'derivedDmg'),
  ])
  await renderOptimize(database)
  const sources = () =>
    screen.getAllByRole('combobox', { name: 'Ordinary Voidflare source' })
  expect(screen.getByText(/^This hit is unavailable/)).toBeTruthy()
  expect(sources()).toHaveLength(1)
  await act(async () => {
    for (const { id } of database.wengines.values) database.wengines.remove(id)
  })
  expect(button('Optimize').disabled).toBe(true)
  expect(sources()).toHaveLength(1)
}, 20000)

it('shows one hit as before, whatever count it has', async () => {
  const { database } = setup({ ...turboVolt, count: 1 })
  const view = await renderOptimize(database, false)
  const html = () => view.container.innerHTML
  const before = html()
  await act(async () => {
    database.teams.setTargetHits('Anby', [turboVolt])
  })
  expect(html()).toBe(before)
  expect(screen.queryByText(/×/)).toBeNull()
}, 20000)

it('edits the list at phone width, from the target and its options', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width'),
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }))
  const { database } = setup(turboVolt)
  await renderOptimize(database, false)
  expect(screen.queryByRole('button', { name: 'Add hits' })).toBeNull()
  click('Metric and hit mode')
  const list = await openList('Add hits')
  await add(list, 'electro engine')
  setCount(count(list, 2), '2')
  fireEvent.click(list.getByRole('button', { name: 'Move hit 2 up' }))
  fireEvent.click(list.getByRole('button', { name: 'Done' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(saved(database)).toEqual([
    ['ChainAttackElectroEngine_0', 2],
    ['BasicAttackTurboVolt_0', 12],
  ])
  // With several hits, the target itself opens the list.
  click(/^Target .*× 2 \+1 more hit$/)
  expect(
    await screen.findByRole('dialog', { name: 'Target hits' })
  ).toBeTruthy()
}, 20000)

describe('hits with a Stunned enemy and without', () => {
  const stunned = (list: List, number: number) =>
    list.getByRole<HTMLInputElement>('checkbox', {
      name: `Enemy is Stunned for hit ${number}`,
    })
  const states = (database: ZzzDatabase) =>
    target(database).hits.map(({ stunned }) => stunned)
  const shared = (database: ZzzDatabase) =>
    target(database).settings.conditionals.some(
      ({ condKey, condValue }) => condKey === 'isStunned' && !!condValue
    )
  const total = () => Number(equippedTotal().replaceAll(',', ''))
  const assumes = () =>
    within(screen.getByRole('group', { name: 'Search assumes', hidden: true }))
  const enemySwitch = () =>
    screen.getByRole<HTMLButtonElement>('button', {
      name: 'Enemy is Stunned',
      hidden: true,
    })

  it('adds the same hit once for each state, and keeps the first one the same as the enemy settings', async () => {
    const { database } = setup({ ...turboVolt, count: 1 })
    await renderOptimize(database, false)
    expect(screen.queryByText(/applies to the first one/)).toBeNull()
    const on = total()
    fireEvent.click(enemySwitch())
    const off = total()
    expect(off).toBeLessThan(on)
    fireEvent.click(enemySwitch())

    const list = await openList('Add hits')
    // The enemy settings decide for a single hit.
    expect(list.queryByRole('checkbox')).toBeNull()
    await add(list, 'turbo volt 1st')
    expect(stunned(list, 2).checked).toBe(true)
    expect(total()).toBeCloseTo(2 * on, -1)
    // Space changes a native checkbox, which stays focused.
    stunned(list, 2).focus()
    fireEvent.click(stunned(list, 2))
    expect(document.activeElement).toBe(stunned(list, 2))
    expect(states(database)).toEqual([true, false])
    expect(total()).toBeCloseTo(on + off, -1)
    const both = equippedTotal()
    expect(
      screen.getByRole('group', {
        name: 'Target with equipped gear',
        hidden: true,
      }).textContent
    ).toMatch(/× 1\(Stunned\).*× 1\(not Stunned\)/)

    // Another first hit brings its state, but the total stays.
    fireEvent.click(list.getByRole('button', { name: 'Move hit 2 up' }))
    expect(states(database)).toEqual([false, true])
    expect(shared(database)).toBe(false)
    expect(equippedTotal()).toBe(both)
    fireEvent.click(stunned(list, 1))
    expect(shared(database)).toBe(true)
    expect(states(database)).toEqual([undefined, undefined])
    expect(total()).toBeCloseTo(2 * on, -1)

    // The enemy settings only change the first one.
    expect(screen.getByText(/applies to the first one/)).toBeTruthy()
    fireEvent.click(enemySwitch())
    expect(stunned(list, 1).checked).toBe(false)
    expect(stunned(list, 2).checked).toBe(true)
    expect(equippedTotal()).toBe(both)
    fireEvent.click(list.getByRole('button', { name: 'Remove hit 1' }))
    expect(shared(database)).toBe(true)
    expect(list.queryByRole('checkbox')).toBeNull()
    expect(total()).toBe(on)
  }, 20000)

  it('says for how many a search assumes it, and names their states in older results', async () => {
    vi.stubGlobal('Worker', SolverWorker)
    const { database, configId } = setup(
      { ...turboVolt, stunned: true },
      { ...turboVolt, stunned: false },
      { ...chain, stunned: false }
    )
    database.optConfigs.set(configId, { levelLow: 0, maxBuildsToShow: 1 })
    database.wengines.new({
      ...initialWengine('DemaraBatteryMarkII'),
      location: 'Anby',
    })
    for (const slot of allDiscSlotKeys)
      addDisc(database, slot, {
        setKey: Number(slot) > 4 ? 'ThunderMetal' : 'WoodpeckerElectro',
        level: 15,
        location: 'Anby',
      })
    await renderOptimize(database)
    const part = assumes().getByRole('button', {
      name: 'Enemy stunned for 1 of 3 hits',
    })
    // It opens the list, where each hit has its own.
    fireEvent.click(part)
    const list = within(
      await screen.findByRole('dialog', { name: 'Target hits' })
    )
    fireEvent.click(list.getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    click('Upgrade candidates')
    expect(
      screen.getByText(/Stunned for 1 of 3 hits, with a/).textContent
    ).toContain('150% Stun DMG Multiplier')
    click('Upgrade candidates')

    click('Optimize')
    await screen.findByText('1 build found', undefined, { timeout: 15000 })
    const [found] = database.generatedBuildList.values
    expect(found.hits?.map(({ stunned }) => stunned)).toEqual([
      true,
      false,
      false,
    ])
    expect(found.targetLabel).toMatch(
      /× 12 \(Stunned\) \+ .*× 12 \(not Stunned\) \+ .*× 1\.5 \(not Stunned\)$/
    )
    // The search and the page add up the same.
    expect(screen.getByText(/^Build 1: Total DMG/).textContent).toContain(
      equippedTotal()
    )
    const change = (edit: (hits: readonly TargetHit[]) => TargetHit[]) =>
      act(async () => {
        database.teams.setTargetHits('Anby', edit)
      })
    await change(([a, b, c]) => [a, c, b])
    expect(screen.queryByText(/From a previous search/)).toBeNull()
    // The first hit now has the other state, which stats and limits use.
    await change(([a, b, c]) => [b, a, c])
    expect(screen.getByText(/From a previous search/).textContent).toContain(
      `${found.targetLabel} · Total DMG · Hit mode: Crit Hit · Enemy stunned for 1 of 3 hits`
    )
    await change((hits) => hits.map((hit) => ({ ...hit, stunned: false })))
    expect(
      assumes().getByRole('button', { name: 'Enemy not stunned' })
    ).toBeTruthy()
    expect(screen.getByText(/From a previous search/).textContent).toContain(
      'Enemy stunned for 1 of 3 hits'
    )
  }, 30000)
})
