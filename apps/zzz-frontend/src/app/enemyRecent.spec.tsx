import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  getTeamEnemy,
  initialWengine,
  type TeamEnemyStat,
  type ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  openBuildsTab,
  renderOptimize,
  setupAnby,
  targetTurboVolt,
} from './optimizeTestUtils'

const tableLoaded = vi.hoisted(() => vi.fn())
vi.mock('@genshin-optimizer/zzz/stats/enemies', async (original) => {
  tableLoaded()
  return original()
})

beforeEach(() => localStorage.clear())
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
})

// All from ZZZ 3.4, HakushinData c89ce79: monster/30042.json and 20007.json.
const thrall = 'Ye Shiyuan the Thrall'
const thrallPreset = { monsterId: 30042, variantId: 31351 }
// 639 DEF at level 50, 858 from level 60
const heavyStriker = { monsterId: 20007, variantId: 11454 }

const recentKey = 'zzzRecentEnemies'
const store = (picks: unknown) =>
  localStorage.setItem(recentKey, JSON.stringify(picks))

const editor = () =>
  within(screen.getByRole('region', { name: 'Enemy Editor' }))
const saved = (database: ZzzDatabase, key: 'Anby' | 'Billy' = 'Anby') =>
  getTeamEnemy(database.teams.get(key)!)

async function openPicker() {
  fireEvent.click(
    editor().getByRole('button', { name: /^(Choose|Change) enemy$/ })
  )
  // The first picker imports the table.
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  return screen.findByRole('combobox', { name: 'Search enemies' })
}
async function closePicker() {
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Search enemies' }), {
    key: 'Escape',
  })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}
const options = () =>
  within(screen.getByRole('listbox', { name: 'Enemies' })).queryAllByRole(
    'option'
  )
const nameOf = (option: HTMLElement) => option.firstElementChild!.textContent
const recentOptions = () => {
  const group = screen.queryByRole('group', { name: 'Recent picks' })
  return group ? within(group).getAllByRole('option') : []
}
async function search(query: string) {
  fireEvent.change(await openPicker(), { target: { value: query } })
  await waitFor(() =>
    expect(
      options().every((option) =>
        option.textContent!.toLowerCase().includes(query.toLowerCase())
      )
    ).toBe(true)
  )
}
async function pick(name: string) {
  await search(name)
  fireEvent.click(options()[0])
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}
const assumed = () => screen.getByRole('group', { name: 'Search assumes' })

// First, while nothing has loaded the table yet.
it('assumes what it did before, and loads no table, without a picked enemy', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database)
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  expect(
    within(assumed())
      .getAllByRole('button')
      .map(({ textContent }) => textContent)
  ).toEqual([
    'Hit mode: Average',
    'Enemy not stunned',
    '0 Setup conditionals on',
  ])
  expect(tableLoaded).not.toHaveBeenCalled()
}, 30000)

it('offers the picked enemy first for another Agent, also after a reload', async () => {
  const { database } = setupAnby({})
  database.chars.getOrCreate('Billy')
  database.teams.getOrCreate('Billy')
  const view = await renderOptimize(database, false)
  await openPicker()
  expect(recentOptions()).toHaveLength(0)
  await closePicker()
  await pick(thrall)
  view.unmount()

  database.dbMeta.set({ optCharKey: 'Billy' })
  await renderOptimize(database, false)
  const input = await openPicker()
  expect(options()[0]).toBe(recentOptions()[0])
  expect(options()[0].textContent).toContain(thrall)
  expect(options()[0].textContent).toContain('Stun DMG Multiplier 200%')
  fireEvent.keyDown(input, { key: 'Enter' })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(saved(database, 'Billy')).toEqual(saved(database))
  expect(saved(database, 'Billy').enemyPreset).toEqual(thrallPreset)
}, 30000)

it('shows each recent enemy once, newest first, and at most five', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  const names = [
    'Dead End Butcher',
    thrall,
    'Sacrifice - Covenant Guardian',
    'Heavy Striker',
    'Metamorphosed - Hornet',
    'Drowned Ideal - Komano Manato',
  ]
  for (const name of names) await pick(name)
  await openPicker()
  expect(recentOptions().map(nameOf)).toEqual(names.toReversed().slice(0, 5))
  // An older one comes first again.
  fireEvent.click(recentOptions()[3])
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await openPicker()
  expect(recentOptions().map(nameOf)).toEqual([
    'Sacrifice - Covenant Guardian',
    'Drowned Ideal - Komano Manato',
    'Metamorphosed - Hornet',
    'Heavy Striker',
    thrall,
  ])
}, 60000)

it('lists a recent enemy only once in a search', async () => {
  store([{ ...heavyStriker, level: 50 }, heavyStriker])
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  await search('Heavy Striker')
  // The table has no level 50, so only the recent picks can offer it.
  expect(
    options()
      .map(nameOf)
      .filter((name) => name!.startsWith('Heavy Striker'))
  ).toEqual(['Heavy Striker · Lv. 50', 'Heavy Striker', 'Heavy Striker MK II'])
  expect(recentOptions()).toHaveLength(1)
}, 30000)

it('tells the same enemy at two levels apart and fills in the DEF of its level', async () => {
  store([
    { ...heavyStriker, level: 50 },
    heavyStriker,
    // The same values as from level 60, so it is the same choice.
    { ...heavyStriker, level: 70 },
  ])
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  await openPicker()
  expect(recentOptions()).toHaveLength(2)
  const [at50, at60] = recentOptions()
  expect(at50.textContent).toContain('Lv. 50')
  expect(at50.textContent).toContain('DEF 639')
  expect(at60.textContent).not.toContain('Lv.')
  expect(at60.textContent).toContain('DEF 858')
  fireEvent.click(at50)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(saved(database)).toMatchObject({
    enemyPreset: { ...heavyStriker, level: 50 },
    enemyDef: 639,
  })
  await openPicker()
  expect(
    recentOptions().map((option) => option.getAttribute('aria-selected'))
  ).toEqual(['true', 'false'])
}, 30000)

it.each([
  ['no JSON', '{'],
  ['no list', '{"monsterId":30042,"variantId":31351}'],
  ['null', 'null'],
  [
    'rows with other shapes',
    '[null,1,"x",[],{},{"monsterId":"30042","variantId":31351},{"monsterId":30042,"variantId":31351,"level":-1}]',
  ],
  // As from a newer version of the app.
  ['an enemy that the table lacks', '[{"monsterId":99999999,"variantId":1}]'],
])(
  'ignores a stored value with %s and still records a pick',
  async (_, raw) => {
    localStorage.setItem(recentKey, raw)
    const { database } = setupAnby({})
    await renderOptimize(database, false)
    await openPicker()
    expect(recentOptions()).toHaveLength(0)
    expect(options().length).toBeGreaterThan(100)
    await closePicker()
    await pick(thrall)
    await openPicker()
    expect(recentOptions().map(nameOf)).toEqual([thrall])
  },
  30000
)

it('fills in an enemy when the browser refuses the storage', async () => {
  const { database } = setupAnby({})
  const view = await renderOptimize(database, false)
  const refuse = () => {
    throw new DOMException('refused', 'QuotaExceededError')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
  await pick(thrall)
  expect(saved(database).enemyPreset).toEqual(thrallPreset)
  await openPicker()
  expect(recentOptions()).toHaveLength(0)
  view.unmount()
}, 30000)

it('keeps recent picks out of the database, and keeps them when it is cleared', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  await pick(thrall)
  await pick('Dead End Butcher')
  // The squad only has its own enemy, and the file has nothing else.
  expect(JSON.stringify(database.exportZOOD())).not.toContain('31351')
  expect(localStorage.getItem(recentKey)).toContain('31351')
  await act(async () => database.clear())
  expect(localStorage.getItem(recentKey)).toContain('31351')
}, 30000)

it('keeps an enemy in the recent picks after Undo', async () => {
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  await pick(thrall)
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(saved(database).enemyPreset).toBeUndefined()
  await openPicker()
  expect(recentOptions().map(nameOf)).toEqual([thrall])
}, 30000)

it('names the picked enemy in the assumptions, and opens the enemy section from there', async () => {
  Element.prototype.scrollIntoView ??= () => {}
  const { database } = setupAnby({})
  await renderOptimize(database)
  const before = assumed().innerHTML

  act(() => {
    database.teams.set('Anby', {
      enemyPreset: { ...heavyStriker, level: 50 },
      enemyDef: 639,
    })
  })
  const enemy = await within(assumed()).findByRole('button', {
    name: /^Enemy: /,
  })
  // Next to whether it is Stunned
  expect(enemy.nextElementSibling!.textContent).toBe('Enemy not stunned')
  const { values } = (
    await import('@genshin-optimizer/zzz/stats/enemies')
  ).getEnemy(heavyStriker, 50)!
  act(() => {
    database.teams.setEnemy('Anby', {
      ...saved(database),
      enemyStunMultiplier: values.stunMultiplier,
      enemyStats: (['res_', 'dazeRes_', 'anomBuildupRes_'] as const).flatMap(
        (q) =>
          Object.entries(values[q]).map(
            ([attribute, value]) =>
              ({ tag: { q, attribute }, value }) as TeamEnemyStat
          )
      ),
    })
  })
  expect(enemy.textContent).toBe('Enemy: Heavy Striker')
  act(() => {
    database.teams.set('Anby', { enemyDef: 640 })
  })
  expect(enemy.textContent).toBe('Enemy: Heavy Striker (values changed)')

  await act(async () => {
    fireEvent.click(enemy)
  })
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('region', { name: 'Enemy Editor' })
    )
  )
  await openBuildsTab(screen.getByRole('tab', { name: 'Optimize & Builds' }))
  act(() => {
    database.teams.set('Anby', { enemyPreset: undefined })
  })
  expect(assumed().innerHTML).toBe(before)
}, 30000)

it('outdates finished results only when a pick changes values', async () => {
  const { database } = setupAnby({ optWengine: true })
  targetTurboVolt(database)
  database.wengines.new(initialWengine('DemaraBatteryMarkII'))
  for (const slotKey of allDiscSlotKeys)
    database.discs.new({
      slotKey,
      setKey: 'AstralVoice',
      rarity: 'S',
      level: 15,
      mainStatKey: discSlotToMainStatKeys[slotKey][0],
      substats: [],
      location: '',
      lock: false,
      trash: false,
    })
  // The values of the example boss, typed by hand in another order.
  const row = (
    q: TeamEnemyStat['tag']['q'],
    attribute: TeamEnemyStat['tag']['attribute'],
    value: number
  ): TeamEnemyStat => ({ tag: { q, attribute }, value })
  database.teams.setEnemy('Anby', {
    enemyPreset: undefined,
    enemyDef: 953,
    enemyStunMultiplier: 200,
    enemyStats: [
      row('resRed_', 'electric', 15),
      ...(['wind', 'ice', 'physical'] as const).flatMap((attribute) =>
        (['anomBuildupRes_', 'dazeRes_', 'res_'] as const).map((q) =>
          row(q, attribute, -20)
        )
      ),
      row('anomBuildupRes_', 'electric', 20),
      row('dazeRes_', 'electric', 20),
      row('res_', 'electric', 40),
    ],
  })
  const typed = saved(database)
  let worker: { onmessage?: (event: MessageEvent) => void } | undefined
  vi.stubGlobal(
    'Worker',
    class {
      onmessage?: (event: MessageEvent) => void
      constructor() {
        worker = this
      }
      postMessage() {}
      terminate() {}
    }
  )
  await renderOptimize(database)
  fireEvent.click(screen.getByRole('button', { name: /^optimize$/i }))
  await waitFor(() => expect(worker?.onmessage).toBeTruthy(), {
    timeout: 10000,
  })
  const ids = [
    database.wengines.keys[0],
    ...allDiscSlotKeys.map(
      (slot) => database.discs.values.find((d) => d.slotKey === slot)!.id
    ),
  ]
  await act(async () => {
    for (const data of [
      {
        ty: 'progress',
        total: 1,
        computed: 1,
        remaining: 0,
        skipped: 0,
        failed: 0,
      },
      { ty: 'result', builds: [{ ids, value: 2000 }] },
    ])
      worker!.onmessage!(new MessageEvent('message', { data }))
  })
  const outdated = () => !!screen.queryByText(/previous search/i)
  const pickOnSetup = async (name: string) => {
    fireEvent.click(screen.getByRole('tab', { name: 'Setup' }))
    await pick(name)
    await openBuildsTab(screen.getByRole('tab', { name: 'Optimize & Builds' }))
  }
  expect(await screen.findByText('1 build found')).toBeTruthy()
  expect(outdated()).toBe(false)

  // Only names the enemy, as its values are the same.
  await pickOnSetup(thrall)
  expect(saved(database)).toEqual({ ...typed, enemyPreset: thrallPreset })
  expect(outdated()).toBe(false)
  for (const enemyPreset of [{ monsterId: 30042, variantId: 31353 }, undefined])
    act(() => {
      database.teams.set('Anby', { enemyPreset })
    })
  expect(outdated()).toBe(false)

  await pickOnSetup('Dead End Butcher')
  expect(outdated()).toBe(true)
}, 60000)

// Last, as it replaces the modules.
it('records nothing in an outdated tab, which refuses the pick', async () => {
  // A tab stays outdated until a reload, so give this one its own modules.
  vi.resetModules()
  const tab = await import('./optimizeTestUtils.js')
  const { database } = tab.setupAnby({})
  await tab.renderOptimize(database, false)
  localStorage.setItem('zzz_db_ver', '9999')
  await pick(thrall)
  expect(database.isCurrent()).toBe(false)
  expect(localStorage.getItem(recentKey)).toBeNull()
}, 30000)
