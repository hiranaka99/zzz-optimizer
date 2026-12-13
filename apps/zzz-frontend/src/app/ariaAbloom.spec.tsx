import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { renderOptimize } from './optimizeTestUtils'

afterEach(() => vi.unstubAllGlobals())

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
}, 30000)
