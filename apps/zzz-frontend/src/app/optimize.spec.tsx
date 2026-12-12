import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import { initialWengine, type OptConfig } from '@genshin-optimizer/zzz/db'
import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import { renderOptimize, setupAnby, targetTurboVolt } from './optimizeTestUtils'

afterEach(() => vi.unstubAllGlobals())

async function openOptimize(filters: Partial<OptConfig> = {}) {
  vi.stubGlobal('Worker', SolverWorker)
  const { database, configId } = setupAnby(filters)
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
  await renderOptimize(database)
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
  act(() => targetTurboVolt(database))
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
  act(() => targetTurboVolt(database))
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

it('keeps focus when committing a stat limit and distinguishes empty, current and previous results', async () => {
  const { database, configId } = await openOptimize({
    optWengine: true,
    useEquipped: true,
    statFilters: [
      {
        tag: { q: 'atk', qt: 'final' },
        value: 0,
        isMax: false,
        disabled: false,
      },
    ],
  })
  act(() => targetTurboVolt(database))
  const limit = screen.getByPlaceholderText('Stat Value')
  act(() => limit.focus())
  fireEvent.change(limit, { target: { value: '999999' } })
  fireEvent.keyDown(limit, { key: 'Enter' })
  expect(limit.matches(':focus')).toBe(true)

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
