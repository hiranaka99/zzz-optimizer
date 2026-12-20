import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import { initialWengine } from '@genshin-optimizer/zzz/db'
import { theme } from '@genshin-optimizer/zzz/theme'
import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import {
  openBuildsTab,
  rejectStorageWrite,
  renderOptimize,
  setupAnby,
  targetTurboVolt,
} from './optimizeTestUtils'

afterEach(() => {
  // Expire pooled workers before restoring the next test's Worker transport.
  if (vi.isFakeTimers()) vi.runOnlyPendingTimers()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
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
  // Worker responses use slot-local indices in the fixture's input order.
  // First W-Engine, Astral Voice in slots 1–4, Bloodwing Nocturne in 5–6.
  const buildIds = [0, 0, 0, 0, 0, 1, 1]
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
  postMessage() {}
  onmessage?: (event: MessageEvent) => void

  fail() {
    this.onmessage?.(
      new MessageEvent('message', {
        data: { ty: 'err', msg: 'worker calculation error' },
      })
    )
  }

  report(total: number, builds: { ids: number[]; value: number }[] = []) {
    const computed = builds.length ? total : 0
    this.onmessage?.(
      new MessageEvent('message', {
        data: {
          ty: 'progress',
          idle: true,
          builds,
          total,
          computed,
          remaining: 0,
          skipped: 0,
          failed: 0,
        },
      })
    )
  }
}

function click(name: RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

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
  await act(async () => {
    database.wengines.set(engine, { location: 'Anby' })
    for (const id of astral) database.discs.set(id, { location: 'Anby' })
    database.wengines.new(initialWengine('DemaraBatteryMarkII'))
  })
  await act(() => vi.dynamicImportSettled())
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
        ids: [1, 0, 0, 0, 0, 1, 1],
        value: 12345.4,
      },
      {
        ids: [0, 1, 1, 0, 0, 0, 0],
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
  for (const row of [first, second]) {
    expect(row.textContent).toMatch(/Previous.*DMG 12345/)
    expect(row.textContent).toContain('Turbo Volt')
    expect(row.textContent).toContain(
      new Date(saved.buildDate).toLocaleString()
    )
  }
  act(() => {
    database.teams.setFrame0('Anby', {
      ref: { sheet: 'stat', name: 'pen', dim: 'final' },
    })
  })
  expect(first.textContent).toMatch(/Previous.*DMG 12345/)
  expect(first.textContent).toContain('Turbo Volt')
  expect(first.textContent).not.toMatch(/PEN|vs equipped/)
}, 30000)

it('keeps the collapsed build score without a percentage when equipped PEN is zero', async () => {
  const { database, buildIds: ids } = await openSearch(1)
  act(() => {
    database.teams.setFrame0('Anby', {
      ref: { sheet: 'stat', name: 'pen', dim: 'final' },
    })
  })
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  vi.useFakeTimers()
  click(/^optimize$/i)
  await afterPaint()
  await act(async () => {
    const worker = Worker.mock.instances[0]
    worker.report(30)
    worker.report(30, [{ ids, value: 42 }])
  })
  const row = screen.getByRole('group', { name: 'Build 1' })
  expect(row.textContent).toContain('PEN 42')
  expect(row.textContent).toContain('vs equipped (0)')
  expect(row.textContent).not.toMatch(/%|NaN|∞|Tied/)
  act(() => targetTurboVolt(database))
  expect(row.textContent).toMatch(/Previous.*Final PEN 42/)
  expect(row.textContent).not.toMatch(/Turbo Volt|DMG|vs equipped/)
}, 30000)

it('defers search controls until first visit and keeps a running search across Setup visits', async () => {
  await openSearch(1, false)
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

it('honors a manual selection when cancelling and restarting before the first paint', async () => {
  const { database, unmount } = await openSearch(4)
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  click(/^Advanced settings$/)
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Workers' }))
  fireEvent.click(screen.getByRole('option', { name: '2 workers' }))
  click(/^Advanced settings$/)
  vi.useFakeTimers()
  click(/^optimize$/i)
  click(/^cancel$/i)
  click(/^optimize$/i)
  await afterPaint()
  expect(Worker.mock.instances).toHaveLength(2)
  unmount()
  for (const worker of Worker.mock.instances)
    expect(worker.terminate).toHaveBeenCalledOnce()
  expect(database.generatedBuildList.values).toEqual([])
})

it('limits the saved builds to the requested count', async () => {
  const { database } = await openSearch(1)
  vi.stubGlobal('Worker', SolverWorker)
  const limit = screen.getByRole('combobox', { name: 'Build limit' })
  expect(limit.textContent).toBe('Up to 5 builds')
  fireEvent.mouseDown(limit)
  fireEvent.click(screen.getByRole('option', { name: 'Up to 2 builds' }))
  vi.useFakeTimers({ shouldAdvanceTime: true })
  click(/^optimize$/i)
  await screen.findByText('2 builds found', {}, { timeout: 10000 })
  expect(database.generatedBuildList.values[0].builds).toHaveLength(2)
  expect(limit.textContent).toBe('Up to 2 builds')
})

it.each(['error', 'result'])(
  'ignores a queued worker %s when cancelling and immediately restarting',
  async (response) => {
    const { database, buildIds: ids } = await openSearch(1)
    const Worker = vi.fn(BrowserWorker)
    vi.stubGlobal('Worker', Worker)
    vi.useFakeTimers()
    click(/^optimize$/i)
    await afterPaint()
    const old = Worker.mock.instances[0]
    // Cancel before the page handles the settled solver promise.
    act(() => {
      if (response === 'error') old.fail()
      else old.report(30, [{ ids, value: 99 }])
    })
    click(/^cancel$/i)
    click(/^optimize$/i)
    await afterPaint()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy()
    expect(database.generatedBuildList.values).toEqual([])
    click(/^cancel$/i)
  }
)

it('drops progress and results for changed filters and saves only the next search', async () => {
  const { database, configId, buildIds: ids } = await openSearch(1)
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  vi.useFakeTimers()
  click(/^optimize$/i)
  await afterPaint()
  const old = Worker.mock.instances[0]
  act(() => old.report(30))
  expect(screen.getByRole('progressbar')).toBeTruthy()
  act(() => {
    database.optConfigs.set(configId, { setFilter4: ['AstralVoice'] })
  })
  expect(old.terminate).toHaveBeenCalledOnce()
  expect(screen.queryByRole('progressbar')).toBeNull()

  click(/^optimize$/i)
  await afterPaint()
  await act(async () => old.report(30, [{ ids, value: 99 }]))
  expect(
    screen.getByRole('progressbar', { name: 'Preparing search' })
  ).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy()
  expect(database.generatedBuildList.values).toEqual([])
  const next = Worker.mock.instances[1]
  await act(async () => {
    next.report(15)
    next.report(15, [{ ids, value: 42 }])
  })
  expect(database.generatedBuildList.values).toMatchObject([
    { builds: [{ value: 42 }] },
  ])
  expect(
    screen.getByRole('combobox', { name: 'Build limit' }).textContent
  ).toBe('Up to 5 builds')
  expect(screen.getByRole('status').textContent).toBe('1 build found')
  expect(screen.queryByRole('progressbar')).toBeNull()
  expect(screen.getByRole('button', { name: 'Optimize' })).toBeTruthy()
  const details = screen.getByRole('button', {
    name: 'Search details',
    expanded: false,
  })
  expect(screen.queryByText(/computed/i)).toBeNull()
  fireEvent.click(details)
  expect(details.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByText(/^Computed:/).textContent).toBe('Computed: 15')
  expect(screen.getByText(/^Skipped:/).textContent).toBe('Skipped: 0')
  fireEvent.click(details)
  expect(screen.queryByText(/^Computed:/)).toBeNull()
  expect(next.terminate).not.toHaveBeenCalled()
  act(() => {
    vi.runOnlyPendingTimers()
  })
  expect(next.terminate).toHaveBeenCalledOnce()
})

it.each(['first list', 'first config link', 'existing list'])(
  'can retry a failed save of the %s without losing the last successful search',
  async (step) => {
    const { database, configId, buildIds: ids } = await openSearch(1)
    const Worker = vi.fn(BrowserWorker)
    vi.stubGlobal('Worker', Worker)
    vi.useFakeTimers()
    async function run(value: number, action = /^optimize$/i) {
      click(action)
      await afterPaint()
      const worker = Worker.mock.instances.at(-1)!
      await act(async () => {
        worker.report(30)
        worker.report(30, [{ ids, value }])
      })
    }
    if (step === 'existing list') await run(42)
    const before = database.exportZOOD()
    const stored = database.storage.entries
    const reject = rejectStorageWrite(
      database,
      step === 'first config link'
        ? configId
        : (database.optConfigs.get(configId)?.generatedBuildListId ??
            database.generatedBuildList.generateKey())
    )
    await run(99)
    expect(screen.getByRole('alert').textContent).toMatch(/could not save/i)
    expect(screen.queryByText(/builds? found/i)).toBeNull()
    expect(database.exportZOOD()).toEqual(before)
    expect(database.storage.entries).toEqual(stored)
    if (step === 'existing list') {
      expect(
        screen.getByRole('group', { name: 'Build 1' }).textContent
      ).toMatch(/Previous.*DMG 42/)
    }
    reject.mockRestore()
    await run(56, /^retry$/i)
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText('1 build found')).toBeTruthy()
    expect(database.generatedBuildList.values).toMatchObject([
      { builds: [{ value: 56 }] },
    ])
    expect(database.optConfigs.getStorage(configId).generatedBuildListId).toBe(
      database.generatedBuildList.keys[0]
    )
  }
)

it('keeps previous builds and search settings after an execution failure until Retry succeeds', async () => {
  const { database, configId, buildIds: ids } = await openSearch(4)
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  click(/^Advanced settings$/)
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Workers' }))
  fireEvent.click(screen.getByRole('option', { name: '1 worker' }))
  act(() => {
    database.optConfigs.set(configId, {
      maxBuildsToShow: 3,
      setFilter4: ['AstralVoice'],
    })
  })
  vi.useFakeTimers()
  click(/^optimize$/i)
  await afterPaint()
  await act(async () =>
    Worker.mock.instances[0].report(15, [{ ids, value: 42 }])
  )

  click(/^optimize$/i)
  await afterPaint()
  const worker = Worker.mock.instances.at(-1)!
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
    Worker.mock.instances.at(-1)!.report(15, [{ ids, value: 56 }])
  )
  expect(screen.queryByText(/previous search/i)).toBeNull()
  expect(database.generatedBuildList.values).toMatchObject([
    { builds: [{ value: 56 }] },
  ])
})

it('can retry after worker initialization fails and shows completion when all builds are pruned', async () => {
  const { database, configId } = await openSearch(4)
  const Worker = vi.fn(
    class extends BrowserWorker {
      override postMessage() {
        throw new Error('failed to clone search')
      }
    }
  )
  vi.stubGlobal('Worker', Worker)
  vi.useFakeTimers()
  click(/^optimize$/i)
  await afterPaint()
  expect(Worker.mock.instances[0].terminate).toHaveBeenCalledOnce()
  expect(screen.getByRole('alert').textContent).toMatch(
    /search failed to start/i
  )
  expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy()
  expect(screen.queryByText(/ready to search|no builds match/i)).toBeNull()
  expect(database.generatedBuildList.values).toEqual([])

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
  Worker.mockClear()
  click(/^retry$/i)
  await afterPaint()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(Worker).not.toHaveBeenCalled()
  expect(database.generatedBuildList.values).toMatchObject([{ builds: [] }])
  expect(screen.getByText('0 builds found')).toBeTruthy()
  expect(screen.queryByRole('progressbar')).toBeNull()
  click(/^Search details$/)
  expect(screen.getByText(/^Computed:/).textContent).toBe('Computed: 0')
  expect(screen.getByText(/^Skipped:/).textContent).toBe('Skipped: 64')
})
