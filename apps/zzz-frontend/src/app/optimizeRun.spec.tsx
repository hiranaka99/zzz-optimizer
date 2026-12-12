import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import { initialWengine, type ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { theme } from '@genshin-optimizer/zzz/theme'
import { act, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import {
  openBuildsTab,
  renderOptimize,
  setupAnby,
  targetTurboVolt,
} from './optimizeTestUtils'

afterEach(() => {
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
  return { database, configId, ...view }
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
    expect(
      screen.getByRole('button', { name: /\d+ Workers?$/ }).textContent
    ).toMatch(new RegExp(`^${expected} Workers?$`))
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

  report(total: number, builds: { ids: string[]; value: number }[] = []) {
    const computed = builds.length ? total : 0
    this.onmessage?.(
      new MessageEvent('message', {
        data: {
          ty: 'progress',
          idle: !computed,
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

it('defers search controls until first visit and keeps a running search across Setup visits', async () => {
  await openSearch(1, false)
  expect(screen.queryByText('Optimize W-Engine')).toBeNull()
  const builds = screen.getByRole('tab', { name: 'Optimize & Builds' })
  await openBuildsTab(builds)
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  vi.useFakeTimers()
  click(/^optimize$/i)
  await afterPaint()
  const worker = Worker.mock.instances[0]
  fireEvent.click(screen.getByRole('tab', { name: 'Setup' }))
  act(() => worker.report(30))
  expect(worker.terminate).not.toHaveBeenCalled()
  fireEvent.click(builds)
  expect(screen.getByRole('progressbar')).toBeTruthy()
  click(/^cancel$/i)
  await afterPaint()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByRole('button', { name: 'Optimize' })).toBeTruthy()
  expect(worker.terminate).toHaveBeenCalledOnce()
  expect(screen.queryByRole('progressbar')).toBeNull()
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
  click(/^3 Workers$/)
  fireEvent.click(screen.getByRole('menuitem', { name: '2 Workers' }))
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

function buildIds(database: ZzzDatabase) {
  return [
    database.wengines.values[0].id,
    ...allDiscSlotKeys.map(
      (slot) =>
        database.discs.values.find(
          (d) =>
            d.slotKey === slot &&
            d.setKey ===
              (Number(slot) <= 4 ? 'AstralVoice' : 'BloodwingNocturne')
        )!.id
    ),
  ]
}

it('drops progress, errors and results for changed filters and saves only the next search', async () => {
  const { database, configId } = await openSearch(1)
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  vi.useFakeTimers()
  click(/^optimize$/i)
  await afterPaint()
  const old = Worker.mock.instances[0]
  act(() => old.report(30))
  expect(screen.getByRole('progressbar')).toBeTruthy()
  act(() => {
    // The rejection is queued, but the filters change before it reaches the page.
    old.fail()
    database.optConfigs.set(configId, { setFilter4: ['AstralVoice'] })
  })
  expect(old.terminate).toHaveBeenCalledOnce()
  expect(screen.queryByRole('progressbar')).toBeNull()

  click(/^optimize$/i)
  await afterPaint()
  const ids = buildIds(database)
  await act(async () => old.report(30, [{ ids, value: 99 }]))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy()
  expect(screen.queryByRole('progressbar')).toBeNull()
  expect(database.generatedBuildList.values).toEqual([])
  const next = Worker.mock.instances[1]
  await act(async () => {
    next.report(15)
    next.report(15, [{ ids, value: 42 }])
  })
  expect(database.generatedBuildList.values).toMatchObject([
    { builds: [{ value: 42 }] },
  ])
  const computed = within(screen.getByText(/^Computed:/))
  expect(computed.getAllByRole('strong').map((n) => n.textContent)).toEqual([
    '15',
    '15',
  ])
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
    '100'
  )
  expect(next.terminate).toHaveBeenCalledOnce()
})

it('keeps previous builds and search settings after an execution failure until Retry succeeds', async () => {
  const { database, configId } = await openSearch(4)
  const ids = buildIds(database)
  const Worker = vi.fn(BrowserWorker)
  vi.stubGlobal('Worker', Worker)
  click(/^3 Workers$/)
  fireEvent.click(screen.getByRole('menuitem', { name: '1 Worker' }))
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
  const worker = Worker.mock.instances[1]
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
  expect(screen.getByRole('button', { name: '1 Worker' })).toBeTruthy()
  expect(screen.getByRole('button', { name: '3 Builds' })).toBeTruthy()
  expect(screen.getByRole('button', { name: /TurboVolt/ })).toBeTruthy()
  expect(database.optConfigs.get(configId)?.setFilter4).toEqual(['AstralVoice'])

  click(/^retry$/i)
  await afterPaint()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByText(/previous search/i)).toBeTruthy()
  await act(async () =>
    Worker.mock.instances[2].report(15, [{ ids, value: 56 }])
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
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
    '100'
  )
})
