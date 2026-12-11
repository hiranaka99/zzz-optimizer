import { createTestDBStorage } from '@genshin-optimizer/common/database'
import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import PageOptimize from '@genshin-optimizer/zzz/page-optimize'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import page_optimize from '../../../../libs/zzz/localization/assets/locales/en/page_optimize.json'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function openSearch(cores: number | undefined) {
  vi.spyOn(navigator, 'hardwareConcurrency', 'get').mockReturnValue(cores!)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
  const i18n = createInstance()
  await i18n.init({ lng: 'en', resources: { en: { page_optimize } } })
  const database = new ZzzDatabase(1, createTestDBStorage('zzz'))
  database.dbMeta.set({ optCharKey: 'Anby' })
  database.chars.getOrCreate('Anby')
  database.teams.getOrCreate('Anby')
  database.teams.setFrame0('Anby', {
    ref: { sheet: 'Anby', name: 'BasicAttackTurboVolt_0', dim: 'standardDmg' },
  })
  const configId = database.optConfigs.new({
    wEngineTypes: ['stun'],
    optWengine: true,
  })
  database.teams.setTeammateOptConfigId('Anby', 'Anby', configId)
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
  const view = render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <ThemeProvider theme={theme}>
          <DatabaseContext.Provider
            value={{ database, databases: [database], setDatabase: () => {} }}
          >
            <PageOptimize />
          </DatabaseContext.Provider>
        </ThemeProvider>
      </MemoryRouter>
    </I18nextProvider>
  )
  fireEvent.click(await screen.findByRole('tab', { name: 'Optimize & Builds' }))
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
  })
}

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
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
    '100'
  )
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
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
    '100'
  )
})
