import {
  createTestDBStorage,
  createTestSandboxStorage,
} from '@genshin-optimizer/common/database'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import { isGenericDmgInstName, toTag } from '@genshin-optimizer/zzz/formula'
import { ZzzDatabase } from '../Database'

describe('TeamDataManager', () => {
  let database: ZzzDatabase
  let teams: ZzzDatabase['teams']
  const mainKey = allCharacterKeys[0]

  beforeEach(() => {
    const dbStorage = createTestDBStorage('zzz')
    database = new ZzzDatabase(1, dbStorage)
    teams = database.teams
  })

  it('lets either squad member clear Windswept, including duplicate saved rows', () => {
    teams.getOrCreate('Pyrois')
    teams.setTeammate('Pyrois', 'Roxy', 0)
    const windswept = {
      sheet: 'anomaly',
      condKey: 'windswept',
      src: 'Pyrois',
      dst: null,
      condValue: 1,
    } as const
    const rows = () => teams.get('Pyrois')!.frames[0].conditionals
    const setWindswept = (src: 'Pyrois' | 'Roxy', value: number) =>
      teams.setFrameConditional(
        'Pyrois',
        0,
        'anomaly',
        'windswept',
        src,
        null,
        value
      )
    teams.setFrame0('Pyrois', {
      conditionals: [{ ...windswept, src: 'Roxy', dst: 'Pyrois' }, windswept],
    })
    expect(rows()).toEqual([windswept])
    setWindswept('Roxy', 0)
    expect(rows()).toEqual([])
    setWindswept('Roxy', 1)
    expect(rows()).toEqual([windswept])
    setWindswept('Pyrois', 0)
    expect(rows()).toEqual([])
  })

  it('saves one squad-wide Contaminated attribute and loads older teams as None', () => {
    const storage = createTestSandboxStorage()
    const windswept = {
      sheet: 'anomaly',
      condKey: 'windswept',
      src: 'Velina',
      dst: null,
      condValue: 1,
    } as const
    storage.set('zzz_team_Velina', {
      teammates: [{ characterKey: 'Velina' }, { characterKey: 'Piper' }],
      frames: [{ conditionals: [windswept] }],
    })
    const reload = () => new ZzzDatabase(1, storage).teams
    // An older team has no Contaminated row, which reads as None.
    expect(reload().get('Velina')?.frames[0].conditionals).toEqual([windswept])

    const teams = reload()
    // Piper sets Physical (4th option): one row for the whole squad.
    teams.setFrameConditional(
      'Velina',
      0,
      'anomaly',
      'contaminatedAttribute',
      'Piper',
      'Velina',
      4
    )
    const contaminated = {
      sheet: 'anomaly',
      condKey: 'contaminatedAttribute',
      src: 'Velina',
      dst: null,
      condValue: 4,
    }
    expect(reload().get('Velina')?.frames[0].conditionals).toEqual([
      windswept,
      contaminated,
    ])
  })

  it('reloads Remielle’s legacy toggles and saves both lingering windows without losing targets', () => {
    const storage = createTestSandboxStorage()
    const ref = {
      sheet: 'Remielle',
      name: 'assist_specialLuminize_dmg',
      dim: 'derivedDmg',
    }
    const selection = (condKey: string, condValue: number) => ({
      sheet: 'Remielle',
      src: 'Remielle',
      dst: null,
      condKey,
      condValue,
    })
    const reload = () => new ZzzDatabase(1, storage).teams
    for (const value of [0, 1]) {
      const conditionals = [
        selection('phaseFlow', value),
        selection('prismatic', value),
      ]
      storage.set('zzz_team_Remielle', {
        teammates: [{ characterKey: 'Remielle' }],
        frames: [{ ref, conditionals }],
      })
      expect(reload().get('Remielle')?.frames[0]).toMatchObject({
        ref,
        conditionals: value ? conditionals : [],
      })
    }
    const saved = reload()
    for (const key of ['phaseFlow', 'prismatic'])
      saved.setFrameConditional(
        'Remielle',
        0,
        'Remielle',
        key,
        'Remielle',
        null,
        2
      )
    expect(reload().get('Remielle')?.frames[0]).toMatchObject({
      ref,
      conditionals: [selection('phaseFlow', 2), selection('prismatic', 2)],
    })
  })

  it('should remove invalid target stat in frame 0', () => {
    const invalid = {
      teammates: [{ characterKey: mainKey }],
      frames: [
        {
          ref: { sheet: 'stat', name: 'INVALID', dim: 'final' },
          enemyStats: [],
        },
      ],
      enemyLvl: 60,
      enemyDef: 0,
      enemyStunMultiplier: 1,
    }
    const result = teams['validate'](invalid, mainKey)
    expect(result?.frames[0]?.ref).toBeUndefined()
  })

  it('keeps valid config references and normalizes mixed frame data on reload', () => {
    const storage = createTestSandboxStorage()
    const config = new ZzzDatabase(1, storage).optConfigs.new()
    const input = {
      teammates: [
        { characterKey: mainKey, optConfigId: config },
        { characterKey: allCharacterKeys[1], optConfigId: 'constructor' },
      ],
      frames: [
        {
          multiplier: -1,
          critMode: 'invalid',
          enemyStats: [
            { tag: { q: 'defRed_', attribute: 'invalid' }, value: 2 },
          ],
          bonusStats: [
            { tag: { q: 'atk', qt: 'base', attribute: 'fire' }, value: 4 },
            { tag: { q: 'invalid', qt: 'combat' }, value: 1 },
          ],
        },
      ],
    }
    storage.set(`zzz_team_${mainKey}`, input)
    const team = new ZzzDatabase(1, storage).teams.get(mainKey)
    expect(team?.teammates.map((t) => t.optConfigId)).toEqual([
      config,
      undefined,
    ])
    expect(team?.frames[0]).toMatchObject({
      multiplier: 1,
      critMode: 'avg',
      enemyStats: [{ tag: { q: 'defRed_' }, value: 2 }],
      bonusStats: [
        { tag: { q: 'atk', qt: 'base' }, value: 4, disabled: false },
      ],
    })
  })

  it('should reject more than 3 teammates', () => {
    const invalid = {
      teammates: allCharacterKeys.slice(0, 4).map((characterKey) => ({
        characterKey,
      })),
      frames: [],
      enemyLvl: 60,
      enemyDef: 0,
      enemyStunMultiplier: 1,
    }
    const result = teams['validate'](invalid, mainKey)
    expect(result).toBeUndefined()
  })

  it('should remove invalid optConfigId on teammate', () => {
    const invalid = {
      teammates: [{ characterKey: mainKey, optConfigId: 'INVALID_ID' }],
      frames: [],
      enemyLvl: 60,
      enemyDef: 0,
      enemyStunMultiplier: 1,
    }
    const result = teams['validate'](invalid, mainKey)
    expect(result?.teammates[0]?.optConfigId).toBeUndefined()
  })

  it('strips damage types from ability opt targets on validate', () => {
    const team = {
      teammates: [{ characterKey: 'Anby' as const }],
      frames: [
        {
          ref: {
            sheet: 'Anby',
            name: 'BasicAttackTurboVolt_0',
            dim: 'standardDmg',
            damageType1: 'basic' as const,
            damageType2: 'aftershock' as const,
          },
          enemyStats: [],
        },
      ],
      enemyLvl: 60,
      enemyDef: 0,
      enemyStunMultiplier: 1,
    }
    const result = teams['validate'](team, 'Anby')
    expect(result?.frames[0]?.ref).toEqual({
      sheet: 'Anby',
      name: 'BasicAttackTurboVolt_0',
      dim: 'standardDmg',
    })
    expect(toTag(result!.frames[0]!.ref!)!.damageType1).toBe('basic')
  })

  it('keeps damage types on generic inst opt targets', () => {
    const team = {
      teammates: [{ characterKey: 'Anby' as const }],
      frames: [
        {
          ref: {
            sheet: 'Anby',
            name: 'standardDmgInst',
            dim: 'standardDmg',
            damageType1: 'basic' as const,
            damageType2: 'aftershock' as const,
          },
          enemyStats: [],
        },
      ],
      enemyLvl: 60,
      enemyDef: 0,
      enemyStunMultiplier: 1,
    }
    const result = teams['validate'](team, 'Anby')
    expect(result?.frames[0]?.ref).toEqual({
      sheet: 'Anby',
      name: 'standardDmgInst',
      dim: 'standardDmg',
      damageType1: 'basic',
      damageType2: 'aftershock',
    })
    expect(isGenericDmgInstName(result?.frames[0]?.ref?.name)).toBe(true)
  })

  it.each(['Claret', 'Sunbringer'] as const)(
    'restores and resaves %s generic targets as Sharp with their row settings',
    (sheet) => {
      const storage = createTestSandboxStorage()
      const settings = { multiplier: 2.5, critMode: 'doubleCrit' } as const
      const overlays = {
        damageType1: 'basic',
        damageType2: 'aftershock',
      } as const
      const legacy = { sheet, name: 'standardDmgInst', dim: 'standardDmg' }
      const sharp = { sheet, name: 'sharpDmgInst', dim: 'sharpDmg' }
      storage.set(`zzz_team_${sheet}`, {
        teammates: [{ characterKey: sheet }],
        frames: [
          { ...settings, ref: { ...legacy, ...overlays } },
          { ...settings, ref: legacy },
        ],
      })
      const loaded = new ZzzDatabase(1, storage).teams
      const expected = [
        { ...settings, ref: { ...sharp, ...overlays } },
        { ...settings, ref: sharp },
      ]
      expect(loaded.get(sheet)?.frames).toMatchObject(expected)
      loaded.setFrame0(sheet, { ...expected[0], description: 'Sharp' })
      expect(storage.get(`zzz_team_${sheet}`)).toMatchObject({
        frames: expected,
      })
      expect(
        new ZzzDatabase(1, storage).teams.get(sheet)?.frames
      ).toMatchObject(expected)
    }
  )

  it('clears unknown named formulas', () => {
    const team = {
      teammates: [{ characterKey: 'Anby' as const }],
      frames: [
        {
          ref: {
            sheet: 'Anby',
            name: 'NotARealFormula_0',
            dim: 'standardDmg',
          },
          enemyStats: [],
        },
      ],
      enemyLvl: 60,
      enemyDef: 0,
      enemyStunMultiplier: 1,
    }
    const result = teams['validate'](team, 'Anby')
    expect(result?.frames[0]?.ref).toBeUndefined()
  })

  it('clears missing dim on a known name', () => {
    const team = {
      teammates: [{ characterKey: 'Anby' as const }],
      frames: [
        {
          ref: {
            sheet: 'Anby',
            name: 'BasicAttackTurboVolt_0',
            dim: 'sheerDmg',
          },
          enemyStats: [],
        },
      ],
      enemyLvl: 60,
      enemyDef: 0,
      enemyStunMultiplier: 1,
    }
    const result = teams['validate'](team, 'Anby')
    expect(result?.frames[0]?.ref).toBeUndefined()
  })

  it('setFrame0 rejects invalid opt targets', () => {
    teams.set(mainKey, {
      teammates: [{ characterKey: mainKey }],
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
      enemyLvl: 60,
      enemyDef: 0,
      enemyStunMultiplier: 1,
    })
    teams.setFrame0(mainKey, {
      ref: { sheet: 'stat', name: 'INVALID', dim: 'final' },
    })
    expect(teams.get(mainKey)?.frames[0]?.ref).toEqual({
      sheet: 'stat',
      name: 'atk',
      dim: 'final',
    })
  })
})
