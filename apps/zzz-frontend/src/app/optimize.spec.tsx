import { createTestDBStorage } from '@genshin-optimizer/common/database'
import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  initialWengine,
  type OptConfig,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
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
import { SolverWorker } from '../../../../tools/testing/SolverWorker'

afterEach(() => vi.unstubAllGlobals())

async function openOptimize(filters: Partial<OptConfig> = {}) {
  vi.stubGlobal('Worker', SolverWorker)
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
  const configId = database.optConfigs.new({
    wEngineTypes: ['stun'],
    ...filters,
  })
  database.teams.setTeammateOptConfigId('Anby', 'Anby', configId)
  for (const slotKey of allDiscSlotKeys) {
    database.discs.new({
      slotKey,
      setKey:
        slotKey === '5' || slotKey === '6'
          ? 'BloodwingNocturne'
          : 'AstralVoice',
      rarity: 'S',
      mainStatKey: discSlotToMainStatKeys[slotKey][0],
      level: 15,
      substats: [
        { key: 'atk_', upgrades: 2 },
        { key: 'def_', upgrades: 2 },
        { key: 'crit_', upgrades: 2 },
        { key: 'crit_dmg_', upgrades: 2 },
      ],
      location: slotKey === '6' ? 'Billy' : '',
      lock: false,
      trash: false,
    })
  }
  database.wengines.new(initialWengine('DemaraBatteryMarkII'))
  render(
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
  return { database, configId }
}

it('explains each missing input and enables Optimize when the last slot is filled', async () => {
  const { database, configId } = await openOptimize()
  const start = () =>
    screen.getByRole<HTMLButtonElement>('button', { name: /^optimize$/i })
  expect(start().disabled).toBe(true)
  expect(screen.getByRole('status').textContent).toMatch(
    /select an optimization target/i
  )
  act(() =>
    database.teams.setFrame0('Anby', {
      ref: {
        sheet: 'Anby',
        name: 'BasicAttackTurboVolt_0',
        dim: 'standardDmg',
      },
    })
  )
  expect(screen.getByText(/equip a W-Engine/i)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Optimize Wengine' }))
  expect(screen.getByText(/no eligible Drive Disc in slot 6/i)).toBeTruthy()
  expect(start().disabled).toBe(true)
  act(() => {
    database.optConfigs.set(configId, { useEquipped: true })
  })
  expect(start().disabled).toBe(false)
  expect(screen.queryByText(/no eligible Drive Disc/i)).toBeNull()
})

it('reports an empty set search only on Optimize and clears it when the filters change', async () => {
  const { database, configId } = await openOptimize({
    optWengine: true,
    useEquipped: true,
    setFilter4: ['ChaoticMetal'],
  })
  act(() =>
    database.teams.setFrame0('Anby', {
      ref: {
        sheet: 'Anby',
        name: 'BasicAttackTurboVolt_0',
        dim: 'standardDmg',
      },
    })
  )
  const start = screen.getByRole<HTMLButtonElement>('button', {
    name: /^optimize$/i,
  })
  expect(start.disabled).toBe(false)
  expect(screen.queryByText(/no builds match/i)).toBeNull()
  fireEvent.click(start)
  expect(await screen.findByText(/no builds match/i)).toBeTruthy()
  expect(start.disabled).toBe(false)
  act(() => {
    database.optConfigs.set(configId, { setFilter4: ['AstralVoice'] })
  })
  expect(screen.queryByText(/no builds match/i)).toBeNull()
  expect(start.disabled).toBe(false)
})

it('can correct an impossible stat limit, then marks the result as previous after an edit', async () => {
  const { database, configId } = await openOptimize({
    optWengine: true,
    useEquipped: true,
    statFilters: [
      {
        tag: { q: 'atk', qt: 'final' },
        value: 999999,
        isMax: false,
        disabled: false,
      },
    ],
  })
  act(() =>
    database.teams.setFrame0('Anby', {
      ref: {
        sheet: 'Anby',
        name: 'BasicAttackTurboVolt_0',
        dim: 'standardDmg',
      },
    })
  )
  const start = () =>
    fireEvent.click(screen.getByRole('button', { name: /^optimize$/i }))
  start()
  expect(
    await screen.findByText(/no builds match/i, {}, { timeout: 10000 })
  ).toBeTruthy()
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
    '100'
  )
  fireEvent.click(
    screen.getByRole('button', { name: 'Delete Stat Constraint' })
  )
  start()
  expect(
    await screen.findByText(/Build 1:/, {}, { timeout: 10000 })
  ).toBeTruthy()
  expect(screen.queryByText(/no builds match/i)).toBeNull()
  expect(screen.queryByText(/previous search/i)).toBeNull()
  act(() => {
    database.optConfigs.set(configId, { slot6: ['atk_'] })
  })
  expect(screen.getByText(/previous search/i)).toBeTruthy()
  expect(screen.queryByRole('progressbar')).toBeNull()
}, 30000)
