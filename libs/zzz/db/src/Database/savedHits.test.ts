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

// Old hits as their raw skills, and the first in-game row with that skill, from
// 3.4 HakushinData c89ce79, character/<id>.json.
it.each<[string, string, number[]]>([
  // 1141012, 1141013, 1141014 -> 1141012 + 1141013, 1141012 + 1141014
  ['Lycaon', 'SpecialAttackTimeToHunt', [0, 0, 1]],
  // 1141015, 1141016, 1141017 -> 1141015 + 1141016, 1141015 + 1141017
  ['Lycaon', 'EXSpecialAttackThrillOfTheHunt', [0, 0, 1]],
  // Already listed as the in-game rows
  ['Manato', 'BasicAttackBlazingWindSlash', [0, 1, 2, 3, 4, 5]],
  // 1441024, 1441025 -> 1441024, 1441024 + 1441025
  ['Manato', 'AssistFollowUpLoneShadowBreakingFang', [0, 1]],
  // 1091009 to 1091012 -> 1091009 + 1091010, 1091011 + 1091012
  ['Miyabi', 'EXSpecialAttackHisetsu', [0, 0, 1, 1]],
  // 1511004, 1511005, 1511006, 1511018 -> the same, but 1511006 + 1511018 last
  ['NangongYu', 'BasicAttackAdorableExplosiveImpact', [0, 1, 2, 3]],
  // Already listed as the in-game rows
  ['Nicole', 'BasicAttackCunningCombo', [0, 1, 2]],
  // 1031103 to 1031106 -> 1031103, 1031104 + 1031105, 1031106
  ['Nicole', 'EXSpecialAttackStuffedSugarcoatedBullet', [0, 1, 1, 2]],
  // 1251011, 1251021, 1251022 -> 1251011 + 1251021 + 1251022
  ['Qingyi', 'EXSpecialAttackMoonlitBegonia', [0, 0, 0]],
  // 1491007, 1491018 -> 1491007 + 1491018, 1491007
  ['Sunna', 'EXSpecialAttackBubblegumBarrage', [0, 0]],
  // 1491008, 1491019 -> 1491008, 1491008 + 1491019
  ['Sunna', 'EXSpecialAttackSpecialPhotographyTechnique', [0, 1]],
])('moves saved hits of %s %s to the row with their skill', (...args) => {
  const [sheet, ability, rows] = args
  const ref = (index: number) => ({
    sheet,
    name: `${ability}_${index}`,
    dim: 'dazeBuildup',
  })
  const storage = createTestSandboxStorage()
  storage.setDBVersion(5)
  storage.set(`zzz_team_${sheet}`, {
    teammates: [{ characterKey: sheet }],
    frames: rows.map((_, index) => ({ ref: ref(index) })),
  })
  const database = new ZzzDatabase(1, storage)
  database.enableFormulaValidation(validation)
  expect(
    database.teams.get(sheet as 'Lycaon')!.frames.map((frame) => frame.ref)
  ).toEqual(rows.map(ref))
})

describe('the hits that search results and saved builds are for', () => {
  const hit = (name: string, dim = 'standardDmg') => ({
    sheet: 'Claret',
    name,
    dim,
  })
  const generic = hit('standardDmgInst')
  const sharp = hit('sharpDmgInst', 'sharpDmg')
  const gone = hit('NotARealFormula_0')
  const list = {
    builds: [],
    buildDate: 1,
    target: generic,
    targetLabel: 'Two hits',
    hits: [
      { ref: generic, count: 4 },
      { ref: generic, count: 1.5 },
    ],
  }
  function load(row: object) {
    const storage = createTestSandboxStorage()
    storage.set('zzz_generatedBuildList_run', row)
    const database = new ZzzDatabase(1, storage)
    expect(database.needsFormulaValidation).toBe(true)
    database.enableFormulaValidation(validation)
    const read = (db: ZzzDatabase) =>
      db.generatedBuildList.get('zzz_generatedBuildList_run')!
    // The corrected refs are saved too.
    expect(read(new ZzzDatabase(1, storage))).toEqual(read(database))
    return read(database)
  }

  it('are corrected like a single target', () => {
    expect(load(list)).toMatchObject({
      target: sharp,
      targetLabel: 'Two hits',
      hits: [
        { ref: sharp, count: 4 },
        { ref: sharp, count: 1.5 },
      ],
    })
  })

  it('keep the place and count of a hit that no longer exists', () => {
    const [first, second] = list.hits
    expect(
      load({ ...list, target: gone, hits: [{ ...first, ref: gone }, second] })
    ).toMatchObject({
      target: undefined,
      targetLabel: 'Two hits',
      hits: [{ count: 4 }, { ref: sharp, count: 1.5 }],
    })
  })

  it('keep whether the enemy was Stunned for each of them', () => {
    const states = (...stunned: unknown[]) =>
      load({
        ...list,
        hits: list.hits.map((hit, i) => ({ ...hit, stunned: stunned[i] })),
      }).hits
    expect(states(true, false)).toMatchObject([
      { ref: sharp, count: 4, stunned: true },
      { ref: sharp, count: 1.5, stunned: false },
    ])
    for (const hit of states('yes', undefined)!)
      expect(hit).not.toHaveProperty('stunned')
  })

  describe('with what each hit added to a build', () => {
    const build = { discIds: {}, value: 30 }
    const read = (row: object) =>
      load({ ...list, ...row }).builds.map(({ hitValues }) => hitValues)

    it('keep it, also for a hit that no longer exists', () => {
      const [first, second] = list.hits
      expect(
        read({
          hits: [{ ...first, ref: gone }, second],
          builds: [{ ...build, hitValues: [30, 0] }],
        })
      ).toEqual([[30, 0]])
    })

    it.each<[string, unknown]>([
      ['is missing', undefined],
      ['doesn’t have one value for each hit', [10, 10, 10]],
      ['has something else than numbers', [10, null]],
      ['isn’t a list', 'broken'],
    ])('drop only that if it %s', (_, hitValues) => {
      const loaded = load({ ...list, builds: [{ ...build, hitValues }] })
      expect(loaded.builds).toMatchObject([{ value: 30 }])
      expect(loaded.builds[0]).not.toHaveProperty('hitValues')
      expect(loaded.hits).toHaveLength(2)
    })

    it('drop it for a single hit', () => {
      const { hits: _, ...single } = list
      const builds = [{ ...build, hitValues: [30, 0] }]
      expect(load({ ...single, builds }).builds[0]).not.toHaveProperty(
        'hitValues'
      )
    })
  })

  it('keep the name of their target, unless it is broken', () => {
    expect(load({ ...list, targetName: ' Stun window ' })).toMatchObject({
      targetName: 'Stun window',
      targetLabel: 'Two hits',
    })
    for (const targetName of ['  ', 5])
      expect(load({ ...list, targetName })).not.toHaveProperty('targetName')
  })

  it('are left out of a list for one hit, as before', () => {
    const { hits: _, ...single } = list
    expect(load(single)).not.toHaveProperty('hits')
    expect(load({ ...list, hits: 'broken' })).not.toHaveProperty('hits')
    expect(load({ ...list, hits: [list.hits[0]] })).not.toHaveProperty('hits')
  })
})
