import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { currentStatus, renderOptimize } from './optimizeTestUtils'

afterEach(() => vi.unstubAllGlobals())

it('selects one Perfect Pitch Abloom and explains why a saved target becomes unavailable', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.dbMeta.set({ optCharKey: 'Aria' })
  database.chars.getOrCreate('Aria')
  database.chars.getOrCreate('Anby')
  database.teams.getOrCreate('Aria')
  await renderOptimize(database)
  expect(
    screen.getByText(/Perfect Pitch Abloom uses one Anomaly source/)
  ).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /^Recommended / }))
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
  expect(currentStatus().textContent).toMatch(warning)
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
  fireEvent.change(contributor, {
    target: { value: getCharacterMeta('Anby').id },
  })
  expect(unavailable.getByText(/Anby · Electric/)).toBeTruthy()
  fireEvent.click(unavailable.getByRole('option', { name: label }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(
    screen.getByRole('button', { name: /Perfect Pitch Abloom DMG/ }).textContent
  ).not.toContain('Unavailable')
  act(() => database.teams.setTeammate('Aria', null, 0))
  const status = within(currentStatus())
  expect(status.getByText(/Anby is no longer in the squad/)).toBeTruthy()
  expect(
    screen.getByRole('button', { name: /Unavailable Perfect Pitch Abloom/ })
  ).toBeTruthy()
  fireEvent.change(status.getByLabelText('Perfect Pitch Abloom source'), {
    target: { value: getCharacterMeta('Aria').id },
  })
  expect(
    screen.queryByRole('button', { name: /Unavailable Perfect Pitch Abloom/ })
  ).toBeNull()
  await act(async () => {
    database.chars.getOrCreate('Remielle')
    database.teams.setTeammate('Aria', 'Remielle', 0)
    database.teams.setConditional(
      'Aria',
      'Aria',
      'abloomContributor',
      'Aria',
      null,
      Number(getCharacterMeta('Remielle').id)
    )
    await vi.dynamicImportSettled()
  })
  expect(currentStatus().textContent).toContain('Remielle applies Lumiflux')
  expect(
    screen.getByRole('button', { name: /Unavailable Perfect Pitch Abloom/ })
  ).toBeTruthy()
})
