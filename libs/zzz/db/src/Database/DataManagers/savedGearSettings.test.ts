import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { ZzzDatabase } from '../Database'

const setting = (
  sheet: string,
  condKey: string,
  src: CharacterKey,
  condValue: number
) => ({ sheet, condKey, src, dst: null, condValue })

/** The settings that a saved squad loads with */
function load(
  members: CharacterKey[],
  conditionals: ReturnType<typeof setting>[]
) {
  const storage = createTestSandboxStorage()
  storage.set(`zzz_team_${members[0]}`, {
    teammates: members.map((characterKey) => ({ characterKey })),
    frames: [{ conditionals }],
  })
  const { teams } = new ZzzDatabase(1, storage, validation)
  return teams.get(members[0])?.frames[0].conditionals
}

// These effects changed, and their settings didn't (#720, #772, #773)
it('loads a saved squad with its gear settings still on', () => {
  const conditionals = [
    setting('RoaringFurnace', 'chainOrUlt', 'Koleda', 2),
    setting('YunkuiTales', 'uponLaunchExSpecialChainOrUlt', 'Koleda', 3),
    setting('BellicoseBlaze', 'fire_aftershocks', 'ZhuYuan', 2),
    setting('RiotSuppressorMarkVI', 'charge', 'ZhuYuan', 1),
    setting('WeepingCradle', 'attack', 'Nicole', 1),
    setting('WeepingCradle', 'stacks', 'Nicole', 6),
    setting('TheVault', 'ether_hit', 'Nicole', 1),
  ]
  expect(load(['ZhuYuan', 'Koleda', 'Nicole'], conditionals)).toEqual(
    conditionals
  )
  const energyGenerationRate = [
    setting('DemaraBatteryMarkII', 'dodgeCounterOrAssistHit', 'Anby', 1),
    setting('SpringEmbrace', 'when_attacked', 'Ben', 1),
  ]
  expect(load(['Billy', 'Anby', 'Ben'], energyGenerationRate)).toEqual(
    energyGenerationRate
  )
})
