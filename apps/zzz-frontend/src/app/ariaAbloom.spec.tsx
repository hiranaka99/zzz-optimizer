import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { valueString } from '@genshin-optimizer/common/util'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { allStats } from '@genshin-optimizer/zzz/stats'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { renderOptimize } from './optimizeTestUtils'

afterEach(() => vi.unstubAllGlobals())

// 3.4 char_Aria_gen.json:217,232–240 and Aria.json:7–34. ZenlessData
// e3945772 BuffTemplateTb Ether_System and AbilityConfigTemplateTb 15011401/2.
it('uses the Optimize hit mode for M2 Perfect Pitch Abloom during Moment', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.dbMeta.set({ optCharKey: 'Aria' })
  database.chars.getOrCreate('Aria')
  database.chars.set('Aria', { promotion: 5, core: 6, mindscape: 2 })
  database.teams.getOrCreate('Aria')
  database.teams.setFrame0('Aria', {
    ref: { sheet: 'Aria', name: 'perfectPitchAbloomDmg', dim: 'derivedDmg' },
  })
  await renderOptimize(database, false)
  expect(
    screen.getByText(/Perfect Pitch Abloom uses one Anomaly source/)
  ).toBeTruthy()
  fireEvent.click(
    screen.getByRole('button', { name: /Moment of Delusion active/ })
  )
  const atk = 124 + 59 * 7.4992 + 222 + 75
  const damage = atk * 0.625 * 2.06 * 2 * 4.1525 * (794 / (794 + 953 * 0.76))
  const check = (mult: number) => {
    const row = screen
      .getAllByText('Perfect Pitch Abloom DMG')
      .find((el) => el.closest('li'))!
    expect(row.closest('li')!.textContent).toContain(valueString(damage * mult))
  }
  check(1.12625)
  for (const [mode, mult] of [
    ['Non-Crit Hit', 1],
    ['Crit Hit', 1.25],
  ] as const) {
    fireEvent.click(screen.getByRole('button', { name: /Hit mode:/ }))
    fireEvent.click(await screen.findByRole('menuitem', { name: mode }))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    check(mult)
  }
}, 30000)

// 3.4 char_Promeia_gen.json:275 and Promeia.json:7–34. A slot 6 Mastery
// disc (consts/src/disc.ts) takes Core F from 148 to 159.1, over the 150 where
// the squad Abloom bonus starts. Each point above it adds 0.35%.
it('keeps the saved Perfect Pitch Abloom and raises it with Promeia’s squad bonus', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.dbMeta.set({ optCharKey: 'Aria' })
  database.chars.getOrCreate('Aria')
  database.chars.set('Aria', { promotion: 5, core: 6 })
  database.chars.getOrCreate('Promeia')
  database.chars.set('Promeia', { promotion: 5, core: 6 })
  database.teams.getOrCreate('Aria')
  database.teams.setTeammate('Aria', 'Promeia', 0)
  database.teams.setFrame0('Aria', {
    ref: { sheet: 'Aria', name: 'perfectPitchAbloomDmg', dim: 'derivedDmg' },
  })
  database.teams.setFrameConditional(
    'Aria',
    0,
    'Aria',
    'abloomContributor',
    'Aria',
    null,
    Number(allStats.char.Aria.id)
  )
  await renderOptimize(database, false)
  const atk = 124 + 59 * 7.4992 + 222 + 75
  const damage = atk * 0.625 * 2.06 * 2 * 4.1525 * (794 / (794 + 953))
  const check = (mult: number) => {
    const row = screen
      .getAllByText('Perfect Pitch Abloom DMG')
      .find((el) => el.closest('li'))!
    expect(row.closest('li')!.textContent).toContain(valueString(damage * mult))
  }
  check(1)
  act(() => {
    database.discs.new({
      setKey: 'AstralVoice',
      rarity: 'S',
      slotKey: '6',
      mainStatKey: 'anomMas_',
      level: 0,
      substats: [
        { key: 'atk_', upgrades: 1 },
        { key: 'def_', upgrades: 1 },
        { key: 'crit_', upgrades: 1 },
      ],
      location: 'Promeia',
      lock: true,
      trash: false,
    })
  })
  check(1 + (148 * 1.075 - 150) * 0.0035)
}, 30000)

it('selects one Perfect Pitch Abloom and explains why a saved target becomes unavailable', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.dbMeta.set({ optCharKey: 'Aria' })
  database.chars.getOrCreate('Aria')
  database.chars.getOrCreate('Anby')
  database.teams.getOrCreate('Aria')
  await renderOptimize(database)
  fireEvent.click(
    screen.getByRole('button', { name: 'Select an optimization target' })
  )
  const picker = within(await screen.findByRole('dialog'))
  expect(picker.getByText(/Aria · Ether \(inferred\)/)).toBeTruthy()
  const label = 'Perfect Pitch Abloom DMG'
  fireEvent.click(picker.getByRole('option', { name: label }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(database.teams.get('Aria')!.frames[0].ref).toEqual({
    sheet: 'Aria',
    name: 'perfectPitchAbloomDmg',
    dim: 'derivedDmg',
  })
  await act(async () => {
    database.teams.setTeammate('Aria', 'Anby', 0)
    await vi.dynamicImportSettled()
  })
  const warning = /Multiple possible sources for Perfect Pitch Abloom/
  expect(screen.getByRole('status').textContent).toMatch(warning)
  fireEvent.click(
    screen.getByRole('button', { name: /Unavailable Perfect Pitch Abloom/ })
  )
  const unavailable = within(await screen.findByRole('dialog'))
  expect(unavailable.getByText(warning)).toBeTruthy()
  expect(unavailable.queryByRole('option', { name: label })).toBeNull()
  expect(
    unavailable.getByRole('option', { name: /Charge Level Three Attack$/ })
  ).toBeTruthy()
  const contributor = unavailable.getByLabelText('Perfect Pitch Abloom source')
  fireEvent.change(contributor, { target: { value: allStats.char.Anby.id } })
  expect(unavailable.getByText(/Anby · Electric/)).toBeTruthy()
  fireEvent.click(unavailable.getByRole('option', { name: label }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(
    screen.getByRole('button', { name: /Perfect Pitch Abloom DMG/ }).textContent
  ).not.toContain('Unavailable')
  act(() => database.teams.setTeammate('Aria', null, 0))
  const status = within(screen.getByRole('status'))
  expect(status.getByText(/Anby is no longer in the squad/)).toBeTruthy()
  expect(
    screen.getByRole('button', { name: /Unavailable Perfect Pitch Abloom/ })
  ).toBeTruthy()
  fireEvent.change(status.getByLabelText('Perfect Pitch Abloom source'), {
    target: { value: allStats.char.Aria.id },
  })
  expect(
    screen.queryByRole('button', { name: /Unavailable Perfect Pitch Abloom/ })
  ).toBeNull()
  await act(async () => {
    database.chars.getOrCreate('Remielle')
    database.teams.setTeammate('Aria', 'Remielle', 0)
    database.teams.setFrameConditional(
      'Aria',
      0,
      'Aria',
      'abloomContributor',
      'Aria',
      null,
      Number(allStats.char.Remielle.id)
    )
    await vi.dynamicImportSettled()
  })
  expect(screen.getByRole('status').textContent).toContain(
    'Remielle applies Lumiflux'
  )
  expect(
    screen.getByRole('button', { name: /Unavailable Perfect Pitch Abloom/ })
  ).toBeTruthy()
}, 30000)
