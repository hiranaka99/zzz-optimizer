import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { allStats } from '@genshin-optimizer/zzz/stats'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { renderOptimize } from './optimizeTestUtils'

afterEach(() => vi.unstubAllGlobals())

// 3.4 char_Promeia_gen.json:275 and Promeia.json:7–34. A slot 6 Mastery
// disc takes Core F above the conversion threshold (consts/src/disc.ts).
it('explains why a squad bonus blocks even Aria’s saved self contribution', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.dbMeta.set({ optCharKey: 'Aria' })
  database.chars.getOrCreate('Aria')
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
  await renderOptimize(database)
  expect(
    screen.queryByRole('button', { name: /Unavailable Perfect Pitch Abloom/ })
  ).toBeNull()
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
  expect(screen.getByRole('status').textContent).toContain(
    'Promeia’s initial Mastery'
  )
  expect(
    screen.getByRole('button', { name: /Unavailable Perfect Pitch Abloom/ })
  ).toBeTruthy()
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
