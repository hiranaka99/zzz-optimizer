import {
  createTestDBStorage,
  createTestSandboxStorage,
} from '@genshin-optimizer/common/database'
import { zzzSource } from '../Interfaces'
import { ZzzDatabase } from './Database'
import { currentDBVersion } from './migrate'

const testDatabaseJson = {
  format: 'ZOD',
  dbVersion: currentDBVersion,
  source: zzzSource,
  version: 1 as const,
  characters: [{ key: 'Anby', level: 1, ascension: 0, core: 0, skill: {} }],
  discs: [],
  wengines: [],
  charMetas: [],
  generatedBuildList: [],
  optConfigs: [],
  teams: [
    {
      id: 'Anby',
      teammates: [{ characterKey: 'Anby' }],
      frames: [
        {
          ref: { sheet: 'stat', name: 'atk', dim: 'final' },
          multiplier: 1,
          critMode: 'avg',
          bonusStats: [],
          conditionals: [],
          enemyStats: [],
        },
      ],
      enemyLvl: 80,
      enemyDef: 953,
      enemyStunMultiplier: 150,
    },
  ],
}

function normalizeForComparison(data: Record<string, unknown>) {
  const clone = structuredClone(data)
  if (clone.dbMeta && typeof clone.dbMeta === 'object') {
    delete (clone.dbMeta as Record<string, unknown>).lastEdit
  }
  if (Array.isArray(clone.generatedBuildList)) {
    for (const build of clone.generatedBuildList) {
      if (build && typeof build === 'object') {
        delete (build as Record<string, unknown>).buildDate
      }
    }
  }
  return clone
}

describe('Database import/export round trip', () => {
  it('reloads migrated targets and sanitized conditionals after export and re-import', () => {
    const database = new ZzzDatabase(1, createTestDBStorage('zzz'))
    const team = testDatabaseJson.teams[0]
    const member = { src: 'Anby', dst: null }
    const astral = { ...member, sheet: 'AstralVoice', condKey: 'astral' }
    const stunned = { ...member, sheet: 'enemy', condKey: 'isStunned' }
    const hit = { sheet: 'Anby', name: 'BasicAttackTurboVolt_0' }
    database.importZOOD(
      {
        ...structuredClone(testDatabaseJson),
        dbVersion: 3,
        teams: [
          {
            ...team,
            frames: [
              {
                tag: { ...hit, q: 'standardDmg', damageType1: 'ult' },
                conditionals: [
                  { ...astral, condValue: 9 },
                  { ...astral, condValue: 1 },
                  { ...stunned, condValue: 2 },
                  { ...stunned, dst: 'Unknown', condValue: 1 },
                  { ...stunned, condKey: 'missing', condValue: 1 },
                  { ...astral, sheet: 'Unknown', condValue: 1 },
                  { ...astral, dst: 'Anby', condValue: 0 },
                ],
              },
              { tag: { ...hit, q: 'sheerDmg' } },
              { tag: { q: 'atk', qt: 'final' } },
            ],
          },
        ],
      },
      false,
      false
    )

    const storage = createTestSandboxStorage()
    new ZzzDatabase(1, storage).importZOOD(database.exportZOOD(), false, false)
    const reloaded = new ZzzDatabase(1, storage)
    const frames = reloaded.teams.get('Anby')?.frames
    expect(frames?.map(({ ref }) => ref)).toEqual([
      { ...hit, dim: 'standardDmg' },
      undefined,
      { sheet: 'stat', name: 'atk', dim: 'final' },
    ])
    expect(frames?.[0].conditionals).toEqual([
      { ...astral, condValue: 3 },
      { ...stunned, condValue: 1 },
    ])
  })

  it('should produce identical JSON across import/export cycles', () => {
    const dbStorage1 = createTestDBStorage('zzz')
    const database1 = new ZzzDatabase(1, dbStorage1)

    const input = structuredClone(testDatabaseJson)
    database1.importZOOD(input, false, false)
    const firstExport = database1.exportZOOD()

    const dbStorage2 = createTestDBStorage('zzz')
    const database2 = new ZzzDatabase(1, dbStorage2)

    database2.importZOOD(firstExport, false, false)
    const secondExport = database2.exportZOOD()

    const firstJson = JSON.stringify(normalizeForComparison(firstExport))
    const secondJson = JSON.stringify(normalizeForComparison(secondExport))

    expect(secondJson).toBe(firstJson)
  })
})

describe('Database migrate v4 FormulaRef', () => {
  it('converts v3 frames[].tag bags to frames[].ref', () => {
    const dbStorage = createTestDBStorage('zzz')
    const database = new ZzzDatabase(1, dbStorage)
    database.importZOOD(
      {
        format: 'ZOD',
        dbVersion: 3,
        source: zzzSource,
        version: 1,
        characters: [
          { key: 'Anby', level: 1, ascension: 0, core: 0, skill: {} },
        ],
        discs: [],
        wengines: [],
        charMetas: [],
        generatedBuildList: [],
        optConfigs: [],
        teams: [
          {
            id: 'Anby',
            teammates: [{ characterKey: 'Anby' }],
            frames: [
              {
                tag: {
                  sheet: 'Anby',
                  name: 'standardDmgInst',
                  q: 'standardDmg',
                  damageType1: 'basic',
                },
                multiplier: 1,
                critMode: 'avg',
                bonusStats: [],
                conditionals: [],
                enemyStats: [],
              },
            ],
            enemyLvl: 80,
            enemyDef: 953,
            enemyStunMultiplier: 150,
          },
        ],
      } as never,
      false,
      false
    )
    expect(database.teams.get('Anby')?.frames[0]?.ref).toEqual({
      sheet: 'Anby',
      name: 'standardDmgInst',
      dim: 'standardDmg',
      damageType1: 'basic',
    })
    expect(
      (database.teams.get('Anby')?.frames[0] as { tag?: unknown } | undefined)
        ?.tag
    ).toBeUndefined()
  })

  it('converts v3 stat bags to sheet:stat refs', () => {
    const dbStorage = createTestDBStorage('zzz')
    const database = new ZzzDatabase(1, dbStorage)
    database.importZOOD(
      {
        format: 'ZOD',
        dbVersion: 3,
        source: zzzSource,
        version: 1,
        characters: [
          { key: 'Anby', level: 1, ascension: 0, core: 0, skill: {} },
        ],
        discs: [],
        wengines: [],
        charMetas: [],
        generatedBuildList: [],
        optConfigs: [],
        teams: [
          {
            id: 'Anby',
            teammates: [{ characterKey: 'Anby' }],
            frames: [
              {
                tag: { q: 'atk', qt: 'final' },
                multiplier: 1,
                critMode: 'avg',
                bonusStats: [],
                conditionals: [],
                enemyStats: [],
              },
            ],
            enemyLvl: 80,
            enemyDef: 953,
            enemyStunMultiplier: 150,
          },
        ],
      } as never,
      false,
      false
    )
    expect(database.teams.get('Anby')?.frames[0]?.ref).toEqual({
      sheet: 'stat',
      name: 'atk',
      dim: 'final',
    })
  })
})
