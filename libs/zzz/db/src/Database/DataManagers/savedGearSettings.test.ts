import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { ZzzDatabase } from '../Database'

// These effects changed, and their settings didn't (#720, #772)
it('loads a saved squad with its gear settings still on', () => {
  const setting = (
    sheet: string,
    condKey: string,
    src: string,
    condValue: number
  ) => ({ sheet, condKey, src, dst: null, condValue })
  const conditionals = [
    setting('RoaringFurnace', 'chainOrUlt', 'Koleda', 2),
    setting('YunkuiTales', 'uponLaunchExSpecialChainOrUlt', 'Koleda', 3),
    setting('BellicoseBlaze', 'fire_aftershocks', 'ZhuYuan', 2),
    setting('RiotSuppressorMarkVI', 'charge', 'ZhuYuan', 1),
    setting('WeepingCradle', 'attack', 'Nicole', 1),
    setting('WeepingCradle', 'stacks', 'Nicole', 6),
    setting('TheVault', 'ether_hit', 'Nicole', 1),
  ]
  const storage = createTestSandboxStorage()
  storage.set('zzz_team_ZhuYuan', {
    teammates: [
      { characterKey: 'ZhuYuan' },
      { characterKey: 'Koleda' },
      { characterKey: 'Nicole' },
    ],
    frames: [{ conditionals }],
  })
  const team = new ZzzDatabase(1, storage, validation).teams.get('ZhuYuan')
  expect(team?.frames[0].conditionals).toEqual(conditionals)
})
