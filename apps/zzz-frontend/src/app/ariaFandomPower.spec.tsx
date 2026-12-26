import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { renderOptimize } from './optimizeTestUtils'

afterEach(() => vi.unstubAllGlobals())

// ZZZ 3.4, stats/Data/Characters/Aria.json: Core 0 gives 115 AM and
// Charge Level Three has 130 infliction. Against 30% RES, M1 leaves 20%.
// char_Aria_gen.json basic.BasicAttackPerfectPitch, mindscapes.1 gives 10% per
// stack and 10% RES ignore.
it('updates Perfect Pitch on the Optimize sheet and reloads the saved Fandom Power count', async () => {
  const storage = createTestSandboxStorage()
  const database = new ZzzDatabase(1, storage)
  const key = 'Aria'
  database.dbMeta.set({ optCharKey: key })
  database.chars.getOrCreate(key)
  database.chars.set(key, { core: 0, mindscape: 1 })
  database.teams.getOrCreate(key)
  database.teams.setTargetSettings(key, {
    enemyStats: [
      { tag: { q: 'anomBuildupRes_', attribute: 'ether' }, value: 30 },
    ],
  })
  const view = await renderOptimize(database, false)
  function check(count: number, buildup: string) {
    const sheet = within(
      screen
        .getByRole('heading', { name: /^Character Mechanics/ })
        .closest('section')!
    )
    expect(
      sheet.getByText(
        `Fandom Power consumed for the next Perfect Pitch (${count})`
      )
    ).toBeTruthy()
    const slider = sheet.getByRole<HTMLInputElement>('slider')
    expect([slider.min, slider.value, slider.max]).toEqual([
      '0',
      String(count),
      '2',
    ])
    const row = (title: string) => within(sheet.getByText(title).closest('li')!)
    expect(row('Charge Level Three Attack').getByText(buildup)).toBeTruthy()
    expect(
      row('Perfect Pitch Ether Anomaly Buildup Bonus').getByText(
        `${count * 10}%`
      )
    ).toBeTruthy()
    expect(
      row(
        'Ether Anomaly Buildup RES ignore on Basic, Special and EX Special Attacks'
      ).getByText('10%')
    ).toBeTruthy()
    return slider
  }
  fireEvent.change(check(0, '1.196'), { target: { value: '1' } })
  fireEvent.change(check(1, '1.316'), { target: { value: '2' } })
  check(2, '1.435')
  view.unmount()
  await renderOptimize(new ZzzDatabase(1, storage), false)
  check(2, '1.435')
}, 30000)
