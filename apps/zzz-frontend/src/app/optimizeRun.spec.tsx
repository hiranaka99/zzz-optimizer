import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import { initialWengine } from '@genshin-optimizer/zzz/db'
import { theme } from '@genshin-optimizer/zzz/theme'
import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import {
  openBuildsTab,
  renderOptimize,
  setupAnby,
  switchAgent,
  targetTurboVolt,
} from './optimizeTestUtils'

// The first render imports Anby's sheets and the Optimize panel. On a busy
// machine that takes seconds, so keep it out of the first test's time limit.
beforeAll(async () => {
  const { unmount } = await renderOptimize(setupAnby({}).database)
  unmount()
}, 30000)

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

async function openSearch(
  cores: number | undefined,
  openBuilds = true,
  testTheme = theme
) {
  vi.spyOn(navigator, 'hardwareConcurrency', 'get').mockReturnValue(cores!)
  const { database, configId } = setupAnby({ optWengine: true })
  targetTurboVolt(database)
  database.wengines.new(initialWengine('DemaraBatteryMarkII'))
  for (const slotKey of allDiscSlotKeys) {
    for (const setKey of ['AstralVoice', 'BloodwingNocturne'] as const) {
      database.discs.new({
        slotKey,
        setKey,
        rarity: 'S',
        level: 15,
        mainStatKey: discSlotToMainStatKeys[slotKey][0],
        substats: [
          { key: 'atk_', upgrades: 2 },
          { key: 'def_', upgrades: 2 },
          { key: 'crit_', upgrades: 2 },
          { key: 'crit_dmg_', upgrades: 2 },
        ],
        location: '',
        lock: false,
        trash: false,
      })
    }
  }
  const view = await renderOptimize(database, openBuilds, testTheme)
  const discIds = (set: 'AstralVoice' | 'BloodwingNocturne') =>
    allDiscSlotKeys.map(
      (slot) =>
        database.discs.values.find(
          (d) => d.slotKey === slot && d.setKey === set
        )!.id
    )
  const buildIds = [
    database.wengines.values[0].id,
    ...discIds('AstralVoice').slice(0, 4),
    ...discIds('BloodwingNocturne').slice(4),
  ]
  return { database, configId, discIds, buildIds, ...view }
}

it.each([
  [1, 1],
  [4, 3],
  [64, 8],
  [undefined, 2],
])(
  'chooses a default worker limit for %s logical cores',
  async (cores, expected) => {
    await openSearch(cores)
    expect(screen.queryByRole('combobox', { name: 'Workers' })).toBeNull()
    const advanced = screen.getByRole('button', {
      name: 'Advanced settings',
      expanded: false,
    })
    fireEvent.click(advanced)
    expect(advanced.getAttribute('aria-expanded')).toBe('true')
    expect(
      screen.getByRole('combobox', { name: 'Workers' }).textContent
    ).toMatch(new RegExp(`^${expected} workers?$`))
  }
)

class BrowserWorker {
  terminate = vi.fn()
  numWorkers?: number
  numOfBuilds?: number
  stopped = false
  postMessage(request: {
    ty?: string
    numWorkers: number
    numOfBuilds: number
  }) {
    if (request.ty === 'stop') {
      this.stopped = true
      return
    }
    this.numWorkers = request.numWorkers
    this.numOfBuilds = request.numOfBuilds
  }
  onmessage?: (event: MessageEvent) => void
  onerror?: (event: Event) => void

  fail() {
    this.onmessage?.(
      new MessageEvent('message', {
        data: { ty: 'err', msg: 'worker calculation error' },
      })
    )
  }

  failLoad() {
    this.onerror?.(new Event('error'))
  }

  failChildLoad() {
    this.onmessage?.(
      new MessageEvent('message', {
        data: { ty: 'err', msg: 'Worker failed to load', load: true },
      })
    )
  }

  report(
    total: number,
    builds: { ids: string[]; value: number }[] = [],
    { best, computed = builds.length ? total : 0 } = {} as {
      best?: number
      computed?: number
    }
  ) {
    this.onmessage?.(
      new MessageEvent('message', {
        data: {
          ty: 'progress',
          total,
          computed,
          remaining: total - computed,
          skipped: 0,
          failed: 0,
          best,
        },
      })
    )
    if (builds.length)
      this.onmessage?.(
        new MessageEvent('message', { data: { ty: 'result', builds } })
      )
  }
}

function click(name: RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

/** For what follows a cold sheet import, which can outlast the default 1 s on
 * a busy machine. The page stays hidden until then. */
const afterSheets = <T,>(check: () => T) => vi.waitFor(check, 10000)

async function afterPaint() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(32)
    // A cold search also waits for eligible W-Engine formulas before dispatch.
    await vi.dynamicImportSettled()
  })
}

it('distinguishes equipment in collapsed builds tied at displayed precision', async () => {
  const { database, configId, discIds } = await openSearch(1)
  const engine = database.wengines.values[0].id
  const astral = discIds('AstralVoice')
  const bloodwing = discIds('BloodwingNocturne')
  await act(async () => {
    database.wengines.set(engine, { location: 'Anby' })
    for (const id of astral) database.discs.set(id, { location: 'Anby' })
    database.wengines.new(initialWengine('DemaraBatteryMarkII'))
  })
  await act(() => vi.dynamicImportSettled())
  const otherEngine = database.wengines.values[1].id
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  vi.useFakeTimers()
  click(/^optimize$/i)
  await afterPaint()
  await act(async () => {
    const worker = Worker.mock.instances[0]
    worker.report(60)
    worker.report(60, [
      {
        ids: [otherEngine, ...astral.slice(0, 4), ...bloodwing.slice(4)],
        value: 12345.4,
      },
      {
        ids: [engine, ...bloodwing.slice(0, 2), ...astral.slice(2)],
        value: 12345.1,
      },
    ])
  })
  const first = screen.getByRole('group', { name: 'Build 1' })
  expect(first.textContent).toContain('DMG 12345')
  expect(first.textContent).toContain('Demara Battery Mark II')
  expect(first.textContent).toContain('4× Astral Voice (slots 1, 2, 3, 4)')
  expect(first.textContent).toContain('2× Bloodwing Nocturne')
  expect(first.textContent).toContain('W-Engine changed')
  expect(first.textContent).toContain('Changed slots: 5, 6')
  const second = screen.getByRole('group', { name: 'Build 2' })
  expect(second.textContent).toContain('4× Astral Voice (slots 3, 4, 5, 6)')
  expect(second.textContent).toContain('Demara Battery Mark II')
  expect(second.textContent).not.toContain('W-Engine changed')
  expect(second.textContent).toContain('Changed slots: 1, 2')
  expect(second.textContent).toContain('DMG 12345')
  expect(first.textContent).toContain('Tied at displayed precision')
  expect(second.textContent).toContain('Tied at displayed precision')
  expect(first.textContent).toMatch(/\+[\d.]+% vs equipped/)
  expect(second.textContent).toMatch(/\+[\d.]+% vs equipped/)

  act(() => {
    database.optConfigs.set(configId, { setFilter4: ['AstralVoice'] })
  })
  expect(screen.getByText(/previous search/i)).toBeTruthy()
  expect(screen.queryByText(/vs equipped/)).toBeNull()
  const [saved] = database.generatedBuildList.values
  expect(saved).toMatchObject({
    target: {
      sheet: 'Anby',
      name: 'BasicAttackTurboVolt_0',
      dim: 'standardDmg',
    },
    targetLabel: expect.stringMatching(/Turbo Volt.*1st-Hit/),
  })
  const run = () => screen.getByText(/previous search/i).textContent
  expect(run()).toMatch(/Turbo Volt.*DMG/)
  expect(run()).toContain(new Date(saved.buildDate).toLocaleString())
  for (const row of [first, second])
    expect(row.textContent).toContain('DMG 12345')
  act(() => {
    database.teams.setTargetHit('Anby', {
      sheet: 'stat',
      name: 'pen',
      dim: 'final',
    })
  })
  expect(first.textContent).toContain('DMG 12345')
  expect(run()).toContain('Turbo Volt')
  expect(first.textContent).not.toMatch(/PEN|vs equipped/)
}, 30000)

it('keeps the collapsed build score without a percentage when equipped PEN is zero', async () => {
  const { database, discIds } = await openSearch(1)
  act(() => {
    database.teams.setTargetHit('Anby', {
      sheet: 'stat',
      name: 'pen',
      dim: 'final',
    })
  })
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  vi.useFakeTimers()
  click(/^optimize$/i)
  await afterPaint()
  const ids = [
    database.wengines.values[0].id,
    ...discIds('AstralVoice').slice(0, 4),
    ...discIds('BloodwingNocturne').slice(4),
  ]
  await act(async () => {
    const worker = Worker.mock.instances[0]
    worker.report(30)
    worker.report(30, [{ ids, value: 42 }])
  })
  const row = screen.getByRole('group', { name: 'Build 1' })
  expect(row.textContent).toContain('PEN 42')
  expect(row.textContent).toContain('vs equipped (0)')
  expect(row.textContent).not.toMatch(/[\d.]%|NaN|∞|Tied/)
  act(() => targetTurboVolt(database))
  expect(screen.getByText(/previous search: PEN · Final/)).toBeTruthy()
  expect(row.textContent).toContain('PEN 42')
  expect(row.textContent).not.toMatch(/Turbo Volt|DMG|vs equipped/)
}, 30000)

it('defers search controls until first visit and keeps a running search across Setup visits', async () => {
  const { database } = await openSearch(1, false)
  expect(screen.queryByText('Optimize W-Engine')).toBeNull()
  const builds = screen.getByRole('tab', { name: 'Optimize & Builds' })
  await openBuildsTab(builds)
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  vi.useFakeTimers()
  click(/^optimize$/i)
  expect(
    screen.getByRole('progressbar', { name: 'Preparing search' })
  ).toBeTruthy()
  await afterPaint()
  const worker = Worker.mock.instances[0]
  fireEvent.click(screen.getByRole('tab', { name: 'Setup' }))
  act(() => worker.report(30))
  expect(worker.terminate).not.toHaveBeenCalled()
  fireEvent.click(builds)
  expect(
    screen.getByRole('progressbar', { name: 'Search progress' })
  ).toBeTruthy()
  click(/^cancel$/i)
  await afterPaint()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.queryByText(/no builds match/i)).toBeNull()
  expect(worker.terminate).toHaveBeenCalledOnce()
  expect(screen.queryByRole('progressbar')).toBeNull()
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: 'Optimize' }).disabled
  ).toBe(false)
  expect(screen.queryByText(/builds? found/i)).toBeNull()

  // The hidden panel still hears about edits while a search is running.
  click(/^optimize$/i)
  await afterPaint()
  fireEvent.click(screen.getByRole('tab', { name: 'Setup' }))
  act(() => {
    database.teams.set('Anby', { enemyDef: 500 })
  })
  expect(Worker.mock.instances[1].terminate).toHaveBeenCalledOnce()
  expect(screen.getByRole('alert').textContent).toMatch(
    /stopped because the setup changed/
  )
}, 30000)

it('ends a running search but keeps the open tab when the player switches Agents', async () => {
  const { database } = await openSearch(1)
  database.chars.getOrCreate('Nicole')
  database.teams.getOrCreate('Nicole')
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  click(/^optimize$/i)
  await vi.waitFor(() => expect(Worker).toHaveBeenCalled(), 10000)
  const [worker] = Worker.mock.instances
  act(() => worker.report(30))
  expect(worker.terminate).not.toHaveBeenCalled()
  await switchAgent('Anby', 'Nicole')
  await afterSheets(() => expect(worker.terminate).toHaveBeenCalledOnce())
  expect(screen.queryByRole('progressbar')).toBeNull()
  expect(screen.getByRole('tab', { selected: true }).textContent).toMatch(
    /Optimize & Builds/
  )
}, 30000)

it('starts from Setup with the keyboard, keeps focus and says why an edit stopped the search', async () => {
  const { database, configId, unmount } = await openSearch(1, false)
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  const start = screen.getByRole('button', { name: 'Optimize' })
  act(() => start.focus())
  fireEvent.keyDown(start, { key: 'Enter', ctrlKey: true })
  // The first visit imports the Optimize panel, which then runs the search
  await act(() => vi.dynamicImportSettled())
  await afterSheets(() => expect(Worker).toHaveBeenCalledOnce())
  expect(screen.getByRole('tab', { selected: true }).textContent).toMatch(
    /Optimize & Builds/
  )
  expect(screen.getByRole('button', { name: 'Cancel' })).toBe(
    document.activeElement
  )
  const [worker] = Worker.mock.instances
  act(() => worker.report(30))
  act(() => {
    database.optConfigs.set(configId, { setFilter4: ['AstralVoice'] })
  })
  expect(worker.terminate).toHaveBeenCalledOnce()
  expect(screen.getByRole('alert').textContent).toMatch(
    /stopped because the disc filters changed/
  )
  click(/^restart$/i)
  await vi.waitFor(() => expect(Worker).toHaveBeenCalledTimes(2))
  expect(screen.queryByRole('alert')).toBeNull()
  unmount()
  expect(Worker.mock.instances[1].terminate).toHaveBeenCalledOnce()
}, 30000)

it('keeps searching while newly equipped gear loads its sheet, and says that a new teammate stopped it', async () => {
  const { database } = await openSearch(1)
  let engine = ''
  act(() => {
    engine = database.wengines.new(initialWengine('SteamOven'))
  })
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  vi.useFakeTimers()
  click(/^optimize$/i)
  // The solver loads the sheet of this W-Engine too.
  await afterSheets(() => expect(Worker).toHaveBeenCalledOnce())
  const [worker] = Worker.mock.instances
  act(() => worker.report(30))
  // Both hide the whole page until the sheets they need are there.
  await act(async () => {
    database.wengines.set(engine, { location: 'Anby' })
  })
  // The page has a progress bar of its own while it loads.
  await afterSheets(() =>
    screen.getByRole('progressbar', { name: 'Search progress' })
  )
  expect(worker.terminate).not.toHaveBeenCalled()
  await act(async () => {
    database.chars.getOrCreate('Nicole')
    database.teams.setTeammate('Anby', 'Nicole', 0)
  })
  await afterSheets(() => screen.getByRole('alert'))
  expect(worker.terminate).toHaveBeenCalledOnce()
  expect(screen.getByRole('alert').textContent).toMatch(
    /stopped because the setup changed/
  )
}, 30000)

it('starts from a number field with the value that is on screen', async () => {
  const { database, configId } = await openSearch(1)
  act(() => {
    database.optConfigs.set(configId, {
      statFilters: [
        {
          tag: { q: 'atk', qt: 'final' },
          isMax: false,
          disabled: false,
          value: 1,
        },
      ],
    })
  })
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  vi.useFakeTimers()
  const field = screen.getByRole<HTMLInputElement>('textbox', {
    name: 'Minimum ATK',
  })
  act(() => field.focus())
  fireEvent.change(field, { target: { value: '25' } })
  // `fireEvent` would render the edit first, which a browser doesn't do.
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false)
  field.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true })
  )
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  await afterPaint()
  expect(database.optConfigs.get(configId)?.statFilters[0].value).toBe(25)
  expect(screen.queryByRole('alert')).toBeNull()
  expect(Worker).toHaveBeenCalledOnce()
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy()
  expect(field.matches(':focus')).toBe(true)
}, 30000)

it('stops a search early with its best builds and says that better ones may exist', async () => {
  const { database, buildIds } = await openSearch(1)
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
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  vi.useFakeTimers()
  click(/^optimize$/i)
  await afterPaint()
  const [worker] = Worker.mock.instances
  act(() => worker.report(4e12))
  expect(screen.queryByRole('button', { name: /^stop/i })).toBeNull()
  act(() => worker.report(4e12, [], { best: 1234, computed: 1e12 }))
  expect(screen.getByText(/Best so far/).textContent).toBe('Best so far: 1234')
  expect(screen.getByText(/Checked or ruled out/).textContent).toMatch(
    /^Checked or ruled out 25% of 4T combinations/
  )
  click(/^stop and keep best$/i)
  expect(worker.stopped).toBe(true)
  expect(document.activeElement).toBe(
    screen.getByRole('region', { name: 'Search controls' })
  )
  await act(async () =>
    worker.onmessage?.(
      new MessageEvent('message', {
        data: { ty: 'result', builds: [{ ids: buildIds, value: 1234 }] },
      })
    )
  )
  expect(screen.getByText('1 build found')).toBeTruthy()
  expect(screen.getByText(/better builds may exist/)).toBeTruthy()
  // The search had no set conditional on, so the build may be underrated.
  const row = screen.getByRole('group', { name: 'Build 1' })
  expect(row.textContent).toContain('4p conditionals were off')
  expect(row.textContent).toMatch(/CRIT Rate[\d.]+%CRIT DMG[\d.]+%ATK\d+/)
  act(() => {
    database.teams.setTargetSettings('Anby', { critMode: 'crit' })
  })
  const run = () => screen.getByText(/previous search/i).textContent
  expect(run()).toMatch(
    /Hit mode: Average · Enemy stunned · 0 conditionals on · .*\. Optimize again/
  )
  expect(screen.getByText(/better builds may exist/)).toBeTruthy()
  // The next search already does what the text would ask for.
  click(/^optimize$/i)
  await afterPaint()
  expect(run()).not.toMatch(/Optimize again/)
}, 30000)

it('marks results as from a previous search once the enemy’s DEF changes', async () => {
  const { buildIds } = await openSearch(1)
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  vi.useFakeTimers()
  click(/^optimize$/i)
  await afterPaint()
  await act(async () =>
    Worker.mock.instances[0].report(60, [{ ids: buildIds, value: 2000 }])
  )
  expect(screen.getByText('1 build found')).toBeTruthy()
  expect(screen.queryByText(/previous search/i)).toBeNull()
  fireEvent.click(screen.getByRole('tab', { name: 'Setup' }))
  const def = screen.getByLabelText('Enemy DEF')
  fireEvent.change(def, { target: { value: '500' } })
  fireEvent.blur(def)
  fireEvent.click(screen.getByRole('tab', { name: 'Optimize & Builds' }))
  expect(screen.getByText(/previous search/i)).toBeTruthy()
}, 30000)

it('keeps results current after equipping one, and compares builds with a pinned one', async () => {
  const { database, discIds, buildIds } = await openSearch(1)
  const [engine] = buildIds
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  vi.useFakeTimers()
  click(/^optimize$/i)
  await afterPaint()
  await act(async () =>
    Worker.mock.instances[0].report(60, [
      { ids: buildIds, value: 2000 },
      { ids: [engine, ...discIds('AstralVoice')], value: 1000 },
    ])
  )
  const second = screen.getByRole('group', { name: 'Build 2' })
  expect(second.textContent).toMatch(/-50(\.0)?% vs build 1/)

  click(/^compare the other builds with build 2$/i)
  expect(screen.getByText(/comparing with build 2/i)).toBeTruthy()
  expect(screen.getByRole('group', { name: 'Build 1' }).textContent).toMatch(
    /\+100(\.0)?% vs build 2.*Changed slots: 5, 6/
  )
  expect(screen.queryByText(/vs equipped/)).toBeNull()
  click(/^compare with equipped$/i)

  click(/^equip build 2$/i)
  await afterPaint()
  expect(screen.getByText(/Equipped build 2 on Anby/)).toBeTruthy()
  expect(database.chars.get('Anby')?.equippedWengine).toBe(engine)
  expect(screen.queryByText(/previous search/i)).toBeNull()
  expect(screen.getByText('2 builds found')).toBeTruthy()
  click(/^undo build 2 on Anby$/i)
  await afterPaint()
  expect(database.chars.get('Anby')?.equippedWengine).toBe('')
  expect(screen.queryByText(/previous search/i)).toBeNull()
  expect(screen.getAllByText(/vs equipped/)).toHaveLength(2)
}, 30000)

it('updates progress without rendering the W-Engine filter again', async () => {
  // Use the theme's render callback to observe the real filter control.
  const renderFilter = vi.fn()
  await openSearch(1, true, {
    ...theme,
    components: {
      ...theme.components,
      MuiButton: {
        styleOverrides: {
          root: ({ ownerState }) => {
            if (ownerState.children === 'Optimize W-Engine') renderFilter()
            return {}
          },
        },
      },
    },
  })
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  vi.useFakeTimers()
  click(/^optimize$/i)
  await afterPaint()
  expect(renderFilter).toHaveBeenCalled()
  renderFilter.mockClear()
  act(() => Worker.mock.instances[0].report(30))
  expect(screen.getByRole('progressbar')).toBeTruthy()
  expect(renderFilter).not.toHaveBeenCalled()
})

it('keeps previous builds and search settings after an execution failure until Retry succeeds', async () => {
  const { database, configId, buildIds: ids } = await openSearch(4)
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  click(/^Advanced settings$/)
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Workers' }))
  fireEvent.click(screen.getByRole('option', { name: '1 worker' }))
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Build limit' }))
  fireEvent.click(screen.getByRole('option', { name: 'Up to 3 builds' }))
  act(() => {
    database.optConfigs.set(configId, { setFilter4: ['AstralVoice'] })
  })
  vi.useFakeTimers()
  click(/^optimize$/i)
  await afterPaint()
  await act(async () =>
    Worker.mock.instances[0].report(15, [{ ids, value: 42 }])
  )

  click(/^optimize$/i)
  await afterPaint()
  expect(Worker.mock.instances).toHaveLength(1)
  const worker = Worker.mock.instances[0]
  expect(worker).toMatchObject({ numWorkers: 1, numOfBuilds: 3 })
  act(() => worker.report(15))
  expect(screen.getByRole('progressbar')).toBeTruthy()
  await act(async () => worker.fail())
  expect(screen.getByRole('alert').textContent).toMatch(
    /failed while calculating/i
  )
  expect(screen.queryByRole('progressbar')).toBeNull()
  expect(screen.queryByText(/no builds match/i)).toBeNull()
  expect(screen.getByText(/previous search/i)).toBeTruthy()
  expect(database.generatedBuildList.values).toMatchObject([
    { builds: [{ value: 42 }] },
  ])
  expect(screen.getByRole('combobox', { name: 'Workers' }).textContent).toBe(
    '1 worker'
  )
  expect(
    screen.getByRole('combobox', { name: 'Build limit' }).textContent
  ).toBe('Up to 3 builds')
  expect(
    screen.getByRole('button', { name: /^Target .*Turbo Volt.*1st-Hit/ })
  ).toBeTruthy()
  expect(database.optConfigs.get(configId)?.setFilter4).toEqual(['AstralVoice'])

  click(/^retry$/i)
  await afterPaint()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByText(/previous search/i)).toBeTruthy()
  await act(async () =>
    Worker.mock.instances[1].report(15, [{ ids, value: 56 }])
  )
  expect(screen.queryByText(/previous search/i)).toBeNull()
  expect(database.generatedBuildList.values).toMatchObject([
    { builds: [{ value: 56 }] },
  ])
})

it('shows the details of a search that ruled out every build', async () => {
  const { database, configId } = await openSearch(4)
  act(() => {
    database.optConfigs.set(configId, {
      allowRainbow: true,
      statFilters: [
        {
          tag: { q: 'hp', qt: 'final' },
          isMax: false,
          disabled: false,
          value: 1_000_000,
        },
      ],
    })
  })
  vi.stubGlobal('Worker', SolverWorker)
  // jsdom can lose its own animation frames after a test with fake timers.
  vi.useFakeTimers()
  click(/^optimize$/i)
  await afterPaint()
  vi.useRealTimers()
  await screen.findByText('0 builds found', {}, { timeout: 10000 })
  expect(screen.queryByRole('progressbar')).toBeNull()
  const details = screen.getByRole('button', {
    name: 'Search details',
    expanded: false,
  })
  expect(screen.queryByText(/^Computed:/)).toBeNull()
  fireEvent.click(details)
  expect(details.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByText(/^Computed:/).textContent).toBe('Computed: 0')
  expect(screen.getByText(/^Skipped:/).textContent).toBe('Skipped: 64')
  fireEvent.click(details)
  expect(screen.queryByText(/^Computed:/)).toBeNull()
}, 30000)

function stubReload() {
  const reload = vi.fn()
  const address = location
  vi.stubGlobal(
    'location',
    new Proxy({} as Location, {
      get: (_, key) => {
        if (key === 'reload') return reload
        const value = Reflect.get(address, key, address)
        return typeof value === 'function' ? value.bind(address) : value
      },
      set: (_, key, value) => Reflect.set(address, key, value, address),
    })
  )
  return reload
}

it('reloads once when the search worker cannot load, then shows a reload message if it still fails', async () => {
  const { buildIds: ids } = await openSearch(1)
  const reload = stubReload()
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  vi.useFakeTimers()

  // First failure after a release reloads once without flashing an error.
  click(/^optimize$/i)
  await afterPaint()
  expect(Worker).toHaveBeenCalledOnce()
  await act(async () => Worker.mock.instances[0].failLoad())
  expect(reload).toHaveBeenCalledOnce()
  expect(Worker.mock.instances[0].terminate).toHaveBeenCalledOnce()
  expect(screen.queryByRole('alert')).toBeNull()

  // If the browser never carries out the reload, settle to the error message.
  await act(() => vi.advanceTimersByTimeAsync(10_000))
  const alert = screen.getByRole('alert')
  expect(alert.textContent).toMatch(/could not be loaded/i)
  expect(screen.queryByRole('progressbar')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }))
  expect(reload).toHaveBeenCalledTimes(2)

  // A retry while the tab already tried reloading does not reload again, and
  // handles a child worker load error even after progress has started.
  click(/^retry$/i)
  await afterPaint()
  expect(Worker.mock.instances).toHaveLength(2)
  act(() => Worker.mock.instances[1].report(15))
  await act(async () => Worker.mock.instances[1].failChildLoad())
  expect(reload).toHaveBeenCalledTimes(2)
  expect(screen.getByRole('alert').textContent).toMatch(/could not be loaded/i)
  expect(screen.queryByRole('progressbar')).toBeNull()

  // Once the worker can load again, Retry succeeds with a fresh worker.
  click(/^retry$/i)
  await afterPaint()
  expect(Worker.mock.instances).toHaveLength(3)
  await act(async () =>
    Worker.mock.instances[2].report(15, [{ ids, value: 42 }])
  )
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByText('1 build found')).toBeTruthy()
}, 30000)

it('shows the load error without reloading when offline', async () => {
  await openSearch(1)
  const reload = stubReload()
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  vi.useFakeTimers()

  click(/^optimize$/i)
  await afterPaint()
  expect(Worker).toHaveBeenCalledOnce()
  await act(async () => Worker.mock.instances[0].failLoad())
  expect(reload).not.toHaveBeenCalled()
  expect(screen.getByRole('alert').textContent).toMatch(/could not be loaded/i)
  expect(screen.queryByRole('progressbar')).toBeNull()
  expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy()
}, 30000)
