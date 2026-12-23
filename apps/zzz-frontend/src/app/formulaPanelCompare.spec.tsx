import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { objKeyMap } from '@genshin-optimizer/common/util'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { fireEvent, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderOptimize } from './optimizeTestUtils'

/** Billy with an equipped Steam Oven, and a generated build with other gear. */
function setupComparison() {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  const key = 'Billy'
  database.dbMeta.set({ optCharKey: key })
  database.chars.getOrCreate(key)
  database.teams.getOrCreate(key)
  const configId = database.optConfigs.new({})
  database.teams.setTeammateOptConfigId(key, key, configId)
  const wengine = (wengineKey: WengineKey, location: typeof key | '') =>
    database.wengines.new({ ...initialWengine(wengineKey), location })
  const discs = (
    setKey: 'FangedMetal' | 'WoodpeckerElectro',
    location: typeof key | ''
  ) =>
    objKeyMap(allDiscSlotKeys, (slotKey) =>
      database.discs.new({
        slotKey,
        setKey,
        rarity: 'S',
        mainStatKey: discSlotToMainStatKeys[slotKey][0],
        level: 0,
        substats: [],
        location,
        lock: false,
        trash: false,
      })
    )
  wengine('SteamOven', key)
  discs('WoodpeckerElectro', key)
  database.optConfigs.newOrSetGeneratedBuildList(configId, {
    buildDate: 1,
    builds: [
      {
        value: 42,
        discIds: discs('FangedMetal', ''),
        wengineId: wengine('CannonRotor', ''),
      },
    ],
  })
  return database
}

it('opens the formulas of both the generated and the equipped build', async () => {
  await renderOptimize(setupComparison())
  fireEvent.click(screen.getByRole('button', { name: 'Expand build 1' }))
  // The build's W-Engine isn't equipped, so its sheet is only imported now.
  fireEvent.click(
    await screen.findByRole(
      'button',
      { name: 'Full calculation sheet for build 1' },
      { timeout: 10000 }
    )
  )
  const details = within(
    screen.getByRole('region', { name: 'Build 1 details' })
  )
  const open = (row: string) => {
    const help = details
      .getAllByRole('listitem')
      .filter((item) => item.textContent.includes(row))
      .flatMap((item) =>
        within(item).queryAllByRole('button', { name: /formula$/ })
      )
    expect(help.length, row).toBeGreaterThan(0)
    fireEvent.click(help[0])
    const dialog = within(
      screen.getByRole('dialog', { name: 'Formula details' })
    )
    return {
      shown: () => dialog.getByRole('tabpanel'),
      openStat: (name: RegExp) =>
        fireEvent.click(dialog.getAllByRole('button', { name })[0]),
      switchTo: (name: string) =>
        fireEvent.click(dialog.getByRole('tab', { name })),
      close: async () => {
        fireEvent.click(dialog.getByRole('button', { name: 'Close' }))
        await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      },
    }
  }

  const crit = open('CRIT Rate')
  crit.openStat(/CRIT Rate/)
  expect(crit.shown().textContent).toContain('Cannon Rotor')
  expect(crit.shown().textContent).not.toContain('Woodpecker Electro')
  crit.switchTo('Equipped build')
  expect(crit.shown().textContent).toContain('Woodpecker Electro')
  expect(crit.shown().textContent).not.toContain('Cannon Rotor')
  await crit.close()

  // Only Cannon Rotor adds this hit.
  const hit = open('Cannon Rotor Additional DMG')
  expect(hit.shown().textContent).toContain('Base DMG')
  hit.switchTo('Equipped build')
  expect(hit.shown().textContent).toBe('This build doesn’t have this value.')
  hit.switchTo('Build 1')
  expect(hit.shown().textContent).toContain('Base DMG')
}, 30000)
