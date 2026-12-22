import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { fireEvent, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderRoster } from './characterTestUtils'

// Nothing here may load a teammate's sheet or labels up front: the editor has
// to load them itself, as it does in a fresh session.
it('names the Agent and trigger of teammates’ Abloom hits in a fresh session', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  for (const key of ['Piper', 'Phoenix', 'Vivian'] as const)
    database.chars.getOrCreate(key)
  database.teams.getOrCreate('Piper')
  database.teams.setTeammate('Piper', 'Phoenix', 0)
  database.teams.setTeammate('Piper', 'Vivian', 1)
  for (const [key, setting] of [
    ['Phoenix', 'basicAbloom'],
    ['Phoenix', 'ultAbloom'],
    ['Vivian', 'abloom'],
  ] as const)
    database.teams.setFrameConditional('Piper', 0, key, setting, key, null, 1)

  // The app's own i18n, which gets each Agent's labels with their sheet. It
  // requests the generated texts over HTTP, and this test needs none of them.
  await i18n.changeLanguage('en')
  renderRoster(database, { translations: i18n })
  vi.stubGlobal('fetch', async () => new Response('{}'))
  fireEvent.click(
    await screen.findByRole('button', { name: /Piper/ }, { timeout: 60000 })
  )
  await screen.findByRole(
    'button',
    { name: 'Delete Character' },
    { timeout: 60000 }
  )
  const ablooms = screen
    .getAllByRole('listitem')
    .map(({ textContent }) => textContent!)
    .filter((text) => /abloom|anomalyDmg/i.test(text))
    .map((text) => text.replace(/[\d,.]+$/, ''))
  expect(ablooms.sort()).toEqual([
    'Phoenix: Basic Attack Abloom DMG',
    'Phoenix: Ultimate Abloom DMG',
    'Vivian: Core Passive Abloom DMG',
  ])
}, 130000)
