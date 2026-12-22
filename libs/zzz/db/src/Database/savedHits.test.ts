import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { ZzzDatabase } from './Database'
// Every ability hit listed before the rows followed the in-game skill screen
// (bae7b1d02), as the DMG dimension of each index. Frozen: never regenerate it.
import savedHits from './savedHitsV5.test.json'

// These two break a row's DMG down and have no Daze or Anomaly Buildup.
const dmgOnly = ['CondensedCyclone_1', 'CondensedCyclone_2']

it.each(Object.entries(savedHits))(
  'still resolves every hit of %s saved in DB version 5',
  (sheet, abilities) => {
    const refs = Object.entries(abilities).flatMap(([ability, dmgDims]) =>
      dmgDims.flatMap((dmg, index) => {
        const name = `${ability}_${index}`
        const dims = dmgOnly.includes(name)
          ? [dmg]
          : [dmg, 'dazeBuildup', 'anomBuildup']
        return dims.map((dim) => ({ sheet, name, dim }))
      })
    )
    const storage = createTestSandboxStorage()
    storage.setDBVersion(5)
    storage.set(`zzz_team_${sheet}`, {
      teammates: [{ characterKey: sheet }],
      frames: refs.map((ref) => ({ ref })),
    })
    const database = new ZzzDatabase(1, storage)
    database.enableFormulaValidation(validation)
    const frames = database.teams.get(sheet as 'Anby')!.frames
    expect(refs.length).toBeGreaterThan(0)
    expect(refs.filter((_, i) => !frames[i].ref)).toEqual([])
  }
)
