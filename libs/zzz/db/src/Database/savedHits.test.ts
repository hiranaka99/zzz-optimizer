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

// Targets whose raw skill is on another row in version 6, with the new row
it.each([
  ['Billy', 'BasicAttackFullFirepower_4', 'BasicAttackFullFirepower_5'], // Finishing Shot
  ['Cissia', 'EXSpecialAttackVenomousBite_1', 'EXSpecialAttackVenomousBite_0'],
  ['Corin', 'DodgeCounterNope_1', 'DodgeCounterNope_0'],
  ['Corin', 'QuickAssistEmergencyMeasures_1', 'QuickAssistEmergencyMeasures_0'],
  // The ones that stay on their row
  ['Billy', 'BasicAttackFullFirepower_2', 'BasicAttackFullFirepower_2'],
  ['Cissia', 'EXSpecialAttackVenomousBite_0', 'EXSpecialAttackVenomousBite_0'],
  ['Ellen', 'BasicAttackIcyBlade_1', 'BasicAttackIcyBlade_1'],
  [
    'Kafka',
    'EXSpecialAttackNocturneHuntRecitative_1',
    'EXSpecialAttackNocturneHuntRecitative_1',
  ],
])('loads the %s target %s of DB version 5 as %s', (sheet, from, to) => {
  const storage = createTestSandboxStorage()
  storage.setDBVersion(5)
  storage.set(`zzz_team_${sheet}`, {
    teammates: [{ characterKey: sheet }],
    frames: [{ ref: { sheet, name: from, dim: 'dazeBuildup' } }],
  })
  const database = new ZzzDatabase(1, storage)
  database.enableFormulaValidation(validation)
  expect(database.teams.get(sheet as 'Anby')!.frames[0].ref).toEqual({
    sheet,
    name: to,
    dim: 'dazeBuildup',
  })
})
