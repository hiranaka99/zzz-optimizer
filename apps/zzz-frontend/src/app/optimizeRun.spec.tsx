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
  click(/^optimize$/i)
  await screen.findByText('2 builds found', {}, { timeout: 10000 })
  expect(database.generatedBuildList.values[0].builds).toHaveLength(2)
  expect(limit.textContent).toBe('Up to 2 builds')
})

it('drops progress and results for changed filters and saves only the next search', async () => {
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
    database.optConfigs.set(configId, { setFilter4: ['AstralVoice'] })
  })
  expect(old.terminate).toHaveBeenCalledOnce()
  expect(screen.queryByRole('progressbar')).toBeNull()

  click(/^optimize$/i)
  await afterPaint()
  const ids = [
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
  await act(async () => old.report(30, [{ ids, value: 99 }]))
  expect(
    screen.getByRole('progressbar', { name: 'Preparing search' })
  ).toBeTruthy()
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
  expect(screen.getByText('Computed: 15')).toBeTruthy()
  expect(screen.getByText('Skipped: 0')).toBeTruthy()
  fireEvent.click(details)
  expect(screen.queryByText('Computed: 15')).toBeNull()
  expect(next.terminate).toHaveBeenCalledOnce()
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
  click(/^optimize$/i)
  await afterPaint()
  expect(Worker).not.toHaveBeenCalled()
  expect(database.generatedBuildList.values).toMatchObject([{ builds: [] }])
  expect(screen.getByText('0 builds found')).toBeTruthy()
  expect(screen.queryByRole('progressbar')).toBeNull()
  click(/^Search details$/)
  expect(screen.getByText('Computed: 0')).toBeTruthy()
  expect(screen.getByText('Skipped: 64')).toBeTruthy()
})
