import {
  createTestDBStorage,
  createTestSandboxStorage,
} from '@genshin-optimizer/common/database'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import {
  type FormulaRef,
  isGenericDmgInstName,
  toTag,
} from '@genshin-optimizer/zzz/formula'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { ZzzDatabase } from '../Database'
import { importZOOD } from '../upload'
import { getTeamEnemy, type TeamEnemy } from './TeamDataManager'

describe('TeamDataManager', () => {
  let database: ZzzDatabase
  let teams: ZzzDatabase['teams']
  const mainKey = allCharacterKeys[0]

  beforeEach(() => {
    const dbStorage = createTestDBStorage('zzz')
    database = new ZzzDatabase(1, dbStorage, validation)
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
      teams.setConditional('Pyrois', 'anomaly', 'windswept', src, null, value)
    teams.setTargetSettings('Pyrois', {
      conditionals: [{ ...windswept, src: 'Roxy', dst: 'Pyrois' }, windswept],
    })
    expect(rows()).toEqual([windswept])
    setWindswept('Roxy', 0)
    expect(rows()).toEqual([])
    setWindswept('Roxy', 1)
    expect(rows()).toEqual([windswept])
    setWindswept('Pyrois', 0)
    expect(rows()).toEqual([])
    const changes: unknown[] = []
    teams.follow('Pyrois', () => changes.push(rows()))
    setWindswept('Roxy', 0)
    expect(changes).toEqual([])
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
    const reload = () => new ZzzDatabase(1, storage, validation).teams
    // An older team has no Contaminated row, which reads as None.
    expect(reload().get('Velina')?.frames[0].conditionals).toEqual([windswept])

    const teams = reload()
    // Piper sets Physical (4th option): one row for the whole squad.
    teams.setConditional(
      'Velina',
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

  it('loads Seed’s Direct Strike from older teams that saved it for one Agent', () => {
    const storage = createTestSandboxStorage()
    const saved = (condKey: string, dst: string | null) => ({
      sheet: 'Seed',
      condKey,
      src: 'Seed',
      dst,
      condValue: 1,
    })
    const load = (mainKey: 'Seed' | 'Soldier11', conditionals: object[]) => {
      storage.set(`zzz_team_${mainKey}`, {
        teammates: [
          { characterKey: mainKey },
          { characterKey: mainKey === 'Seed' ? 'Soldier11' : 'Seed' },
        ],
        frames: [{ conditionals }],
      })
      return new ZzzDatabase(1, storage, validation).teams.get(mainKey)!
        .frames[0].conditionals
    }
    const directStrike = saved('directStrike', null)
    // Saved on Seed's card in Soldier 11's team, and on Seed's own page
    for (const key of ['Soldier11', 'Seed'] as const)
      expect(load(key, [saved('directStrike', key)]), key).toEqual([
        directStrike,
      ])
    // The former second setting for Mindscape 2 is dropped.
    expect(
      load('Soldier11', [
        saved('directStrike', 'Soldier11'),
        saved('directStrike', null),
        saved('directStrikeDisplay', null),
      ])
    ).toEqual([directStrike])
  })

  it('loads Nekomata’s saved back attack settings next to a Stunned enemy', () => {
    const storage = createTestSandboxStorage()
    const setting = (sheet: string, condKey: string) => ({
      sheet,
      condKey,
      src: 'Nekomata',
      dst: null,
      condValue: 1,
    })
    const conditionals = [
      setting('Nekomata', 'from_behind'),
      setting('Nekomata', 'pawpad_ambush'),
      setting('enemy', 'isStunned'),
    ]
    storage.set('zzz_team_Nekomata', {
      teammates: [{ characterKey: 'Nekomata' }],
      frames: [{ conditionals }],
    })
    const { teams } = new ZzzDatabase(1, storage, validation)
    expect(teams.get('Nekomata')?.frames[0].conditionals).toEqual(conditionals)
  })

  it('saves one Anomaly on the enemy for the squad and loads older teams without one', () => {
    const storage = createTestSandboxStorage()
    const ref = {
      sheet: 'Kafka',
      name: 'core_lightningSurge_dmg',
      dim: 'anomalyDmg',
    }
    storage.set('zzz_team_Kafka', {
      teammates: [{ characterKey: 'Kafka' }, { characterKey: 'Burnice' }],
      frames: [{ conditionals: [], ref }],
    })
    const reload = () =>
      new ZzzDatabase(1, storage, validation).teams.get('Kafka')!.frames[0]
    // No row reads as Electric, and the saved Optimize target survives.
    expect(reload().conditionals).toEqual([])
    expect(reload().ref).toEqual(ref)

    const { teams } = new ZzzDatabase(1, storage, validation)
    const set = (src: 'Kafka' | 'Burnice', value: number) =>
      teams.setConditional(
        'Kafka',
        'anomaly',
        'enemyAnomaly',
        src,
        src === 'Kafka' ? null : 'Kafka',
        value
      )
    const row = (condValue: number) => ({
      sheet: 'anomaly',
      condKey: 'enemyAnomaly',
      src: 'Kafka',
      dst: null,
      condValue,
    })
    set('Burnice', 1)
    expect(reload().conditionals).toEqual([row(1)])
    // Genesis Flare, the last choice, replaces the teammate's value.
    set('Kafka', 8)
    expect(reload().conditionals).toEqual([row(8)])
    set('Burnice', 0)
    expect(reload().conditionals).toEqual([])
    // Who built it is one value for the squad too, saved by game ID
    teams.setConditional(
      'Kafka',
      'anomaly',
      'enemyAnomalyBuilder',
      'Burnice',
      'Kafka',
      1171
    )
    expect(reload().conditionals).toEqual([
      { ...row(1171), condKey: 'enemyAnomalyBuilder' },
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
    const reload = () => new ZzzDatabase(1, storage, validation).teams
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
      saved.setConditional('Remielle', 'Remielle', key, 'Remielle', null, 2)
    expect(reload().get('Remielle')?.frames[0]).toMatchObject({
      ref,
      conditionals: [selection('phaseFlow', 2), selection('prismatic', 2)],
    })
  })

  describe('Remielle’s Luminize targets', () => {
    const key = 'Remielle' as const
    const row = (condKey: string, condValue: number) => ({
      sheet: key,
      src: key,
      dst: null,
      condKey,
      condValue,
    })
    // Jane as the ordinary source, and 1 ordinary and 2 Special Voidflares
    const conditionals = [
      row('voidflareContributor', Number(getCharacterMeta('Jane').id)),
      row('storedVoidflares', 3),
      row('storedSpecialVoidflares', 2),
    ]
    const frame = (name: string) => ({
      ref: { sheet: key, name, dim: 'derivedDmg' },
      conditionals,
    })
    const skills = ['assist', 'ult', 'basic_rainbowsEnd', 'basic_fleetingGrace']

    function reload(
      frames: ReturnType<typeof frame>[],
      mates: readonly string[]
    ) {
      const storage = createTestSandboxStorage()
      storage.set(`zzz_team_${key}`, {
        teammates: [key, ...mates].map((characterKey) => ({ characterKey })),
        frames,
      })
      return new ZzzDatabase(1, storage, validation).teams.get(key)
    }

    // 3.4 char_Remielle_gen.json core and mindscapes.4
    it('never revives a refill that Phase Flow canceled, and loads an unknown source as spent', () => {
      const [refill, spent] = [2, 3]
      const storage = createTestSandboxStorage()
      const open = () => new ZzzDatabase(1, storage, validation).teams
      const source = (teams = open()) =>
        teams
          .get(key)!
          .frames[0].conditionals.find(
            ({ condKey }) => condKey === 'm6SpecialVoidflares'
          )?.condValue
      const save = (condValue: number) =>
        storage.set(`zzz_team_${key}`, {
          teammates: [{ characterKey: key }],
          frames: [{ conditionals: [row('m6SpecialVoidflares', condValue)] }],
        })
      save(99)
      expect(source()).toBe(spent)
      save(refill)
      expect(source()).toBe(refill)
      const teams = open()
      teams.setConditional(key, key, 'phaseFlow', key, null, 1)
      expect(source(teams)).toBe(spent)
      teams.setConditional(key, key, 'phaseFlow', key, null, 0)
      expect(source()).toBe(spent)
    })

    it('keeps a saved full-store target through reload and squad reordering', () => {
      for (const skill of skills) {
        const saved = frame(`${skill}_fullStoreLuminize_dmg`)
        expect(toTag(saved.ref), skill).toBeDefined()
        for (const mates of [
          ['Jane', 'Yanagi'],
          ['Yanagi', 'Jane'],
        ]) {
          const team = reload([saved], mates)
          expect(team?.frames[0], `${skill} ${mates}`).toMatchObject(saved)
          expect(team?.teammates.map((t) => t.characterKey)).toEqual([
            key,
            ...mates,
          ])
        }
      }
    })

    it('loads a team saved before full-store targets unchanged', () => {
      const frames = skills.flatMap((skill) =>
        ['luminize', 'specialLuminize'].map((kind) =>
          frame(`${skill}_${kind}_dmg`)
        )
      )
      expect(reload(frames, ['Jane', 'Yanagi'])?.frames).toMatchObject(frames)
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
      enemyDef: 0,
      enemyStunMultiplier: 1,
    }
    const result = teams['validate'](invalid, mainKey)
    expect(result?.frames[0]?.ref).toBeUndefined()
  })

  // Only stats to look at (#773, #775)
  it.each(['enerGenRate_', 'indep_dmg_'])(
    'doesn’t load %s as a target or a bonus stat',
    (stat) => {
      const storage = createTestSandboxStorage()
      const bonus = (q: string) => ({ tag: { q, qt: 'combat' }, value: 0.2 })
      const target = (name: string) => ({ sheet: 'stat', name, dim: 'final' })
      storage.set(`zzz_team_${mainKey}`, {
        teammates: [{ characterKey: mainKey }],
        frames: ['enerRegen', stat].map((name) => ({
          ref: target(name),
          bonusStats: [bonus('enerRegen_'), bonus(stat)],
        })),
      })
      const team = new ZzzDatabase(1, storage, validation).teams.get(mainKey)
      expect(team?.frames.map(({ ref }) => ref)).toEqual([
        target('enerRegen'),
        undefined,
      ])
      for (const { bonusStats } of team!.frames)
        expect(bonusStats.map(({ tag }) => tag.q)).toEqual(['enerRegen_'])
    }
  )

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

  describe('rows of a squad that this version can’t read', () => {
    const key = 'Anby'
    const ref = { sheet: key, name: 'standardDmgInst', dim: 'standardDmg' }
    const conditional = {
      sheet: 'SwingJazz',
      condKey: 'chain_or_ult',
      src: key,
      dst: null,
      condValue: 1,
    }
    const bonusStat = { tag: { q: 'atk', qt: 'combat' }, value: 4 }
    const enemyStat = { tag: { q: 'defRed_' }, value: 2 }
    const frame = {
      ref,
      multiplier: 2,
      bonusStats: [bonusStat],
      conditionals: [conditional],
      enemyStats: [enemyStat],
    }
    /** The squad after a reload, and after another one from what that saved. */
    function load(frames: unknown[], bangboo?: object) {
      const storage = createTestSandboxStorage()
      storage.set(`zzz_team_${key}`, {
        teammates: [{ characterKey: key }],
        frames,
        bangboo,
      })
      const { teams } = new ZzzDatabase(1, storage, validation)
      const team = teams.get(key)!
      expect(new ZzzDatabase(1, storage, validation).teams.get(key)).toEqual(
        team
      )
      return team
    }

    it.each([
      ['a bonus stat', 'bonusStats', { value: 1 }],
      ['a setting', 'conditionals', { ...conditional, dst: undefined }],
      ['an enemy stat', 'enemyStats', { tag: null, value: 1 }],
    ] as const)('lose only %s', (_name, list, row) => {
      const [expected] = load([frame]).frames
      expect(expected[list]).toHaveLength(1)
      const team = load([{ ...frame, [list]: [row, ...frame[list]] }])
      expect(team.frames).toEqual([expected])
    })

    it('keep a bonus stat without its unknown damage type', () => {
      const tag = { q: 'dmg_', qt: 'combat', damageType1: 'basic' }
      const { frames } = load([
        {
          ...frame,
          bonusStats: [
            bonusStat,
            { tag: { ...tag, damageType2: 'unknown' }, value: 3 },
          ],
        },
      ])
      expect(frames[0].bonusStats).toEqual([
        { ...bonusStat, disabled: false },
        { tag, value: 3, disabled: false },
      ])
    })

    it.each([
      ['no dimension', { ...ref, dim: undefined }, undefined],
      ['no text as its name', { ...ref, name: 5 }, undefined],
      ['an unknown damage type', { ...ref, damageType2: 'unknown' }, ref],
    ])(
      'keep the settings and other hits next to a target with %s',
      (_name, broken, expected) => {
        const [first, second] = load([frame, frame]).frames
        expect(second.ref).toEqual(ref)
        const { frames } = load([{ ...frame, ref: broken }, frame])
        expect(frames).toEqual([{ ...first, ref: expected }, second])
      }
    )

    it('lose only the hit that is no object', () => {
      expect(load([frame, null]).frames).toEqual(load([frame]).frames)
    })

    it('lose only the broken setting of a Bangboo', () => {
      const setting = { src: key, condKey: 'superstar', condValue: 1 }
      const { condKey: _, ...broken } = setting
      const bangboo = (conditionals: object[]) =>
        load([frame], { key: 'Snap', conditionals }).bangboo!.conditionals
      expect(bangboo([setting])).toHaveLength(1)
      expect(bangboo([broken, setting])).toEqual(bangboo([setting]))
    })
  })

  it.each([
    ['Aria', 'momentOfDelusion'],
    ['NangongYu', 'coreBuff'],
    ['Norma', 'enNahBarrage'],
    ['Promeia', 'presumptionOfGuilt'],
    ['Sigrid', 'skyKnight'],
    ['StarlightBilly', 'driveSuppression'],
    ['Sunna', 'afterUltimate'],
  ] as const)(
    'loads a team that still has the settings removed from %s',
    (key, current) => {
      const storage = createTestSandboxStorage()
      const setting = (condKey: string, condValue: number) => ({
        sheet: key,
        condKey,
        src: key,
        dst: null,
        condValue,
      })
      storage.set(`zzz_team_${key}`, {
        teammates: [{ characterKey: key }],
        frames: [
          {
            conditionals: [
              setting('boolConditional', 1),
              setting('listConditional', 2),
              setting(current, 1),
              setting('numConditional', 2),
            ],
          },
        ],
      })
      const team = new ZzzDatabase(1, storage, validation).teams.get(key)
      expect(team?.frames[0].conditionals).toEqual([setting(current, 1)])
    }
  )

  // Billy's M4 was once a CRIT Rate in %, from 0 to 32 (#473). 1 to 4 would
  // also be valid tiers of the current setting.
  it.each([1, 4, 5, 32])(
    'drops the old Mindscape 4 distance %i from a team with Billy',
    (distance) => {
      const storage = createTestSandboxStorage()
      const setting = (condKey: string, condValue: number) => ({
        sheet: 'Billy',
        condKey,
        src: 'Billy',
        dst: null,
        condValue,
      })
      storage.set('zzz_team_Billy', {
        teammates: [{ characterKey: 'Billy' }],
        frames: [
          {
            conditionals: [
              setting('distance', distance),
              setting('m6_stacks', 5),
            ],
          },
        ],
      })
      const { teams } = new ZzzDatabase(1, storage, validation)
      expect(teams.get('Billy')?.frames[0].conditionals).toEqual([
        setting('m6_stacks', 5),
      ])
    }
  )

  // Dialyn's previous squad member was once picked by hand (#538)
  describe("teams with Dialyn's removed previous-member settings", () => {
    const key = 'Dialyn'
    const setting = (condKey: string, condValue: number) => ({
      sheet: key,
      condKey,
      src: key,
      dst: null,
      condValue,
    })
    const kept = [
      setting('malicious_complaint', 1),
      setting('overwhelmingly_positive', 1),
    ]
    const saved = {
      teammates: [key, 'Nicole', 'Billy'].map((characterKey) => ({
        characterKey,
      })),
      frames: [
        {
          conditionals: [
            setting('prevMember', 1),
            kept[0],
            setting('atk_sheerForce', 3000),
            kept[1],
          ],
        },
      ],
    }
    const expectLoaded = (db: ZzzDatabase) => {
      const team = db.teams.get(key)
      expect(team?.frames[0].conditionals).toEqual(kept)
      expect(team?.teammates.map((t) => t.characterKey)).toEqual([
        key,
        'Nicole',
        'Billy',
      ])
    }

    it('load from storage, also when the formula catalog arrives later', () => {
      const storage = createTestSandboxStorage()
      storage.set(`zzz_team_${key}`, saved)
      expectLoaded(new ZzzDatabase(1, storage, validation))
      const late = createTestSandboxStorage()
      late.set(`zzz_team_${key}`, saved)
      const db = new ZzzDatabase(1, late)
      db.enableFormulaValidation(validation)
      expectLoaded(db)
    })

    it('load from an export', () => {
      const file = JSON.parse(
        JSON.stringify({
          ...database.exportZOOD(),
          teams: [{ id: key, ...saved }],
        })
      )
      importZOOD(database, file, false, false)
      expectLoaded(database)
    })
  })

  // No formula read the enemy's level (#728)
  it.each([60, 80, '80', null])(
    'loads an older team with enemy level %j and saves it without',
    (enemyLvl) => {
      const storage = createTestSandboxStorage()
      storage.set(`zzz_team_${mainKey}`, {
        teammates: [{ characterKey: mainKey }],
        frames: [],
        enemyLvl,
        enemyDef: 800,
        enemyStunMultiplier: 175,
      })
      const db = new ZzzDatabase(1, storage, validation)
      expect(db.teams.get(mainKey)).toEqual({
        id: mainKey,
        teammates: [{ characterKey: mainKey }],
        frames: [],
        enemyDef: 800,
        enemyStunMultiplier: 175,
      })
      const saved = () => storage.getString(`zzz_team_${mainKey}`)
      expect(saved()).not.toContain('enemyLvl')
      db.teams.set(mainKey, { enemyDef: 900 })
      expect(saved()).toContain('900')
      expect(saved()).not.toContain('enemyLvl')
    }
  )

  it('should reject more than 3 teammates', () => {
    const invalid = {
      teammates: allCharacterKeys.slice(0, 4).map((characterKey) => ({
        characterKey,
      })),
      frames: [],
      enemyDef: 0,
      enemyStunMultiplier: 1,
    }
    const result = teams['validate'](invalid, mainKey)
    expect(result).toBeUndefined()
  })

  it('drops unknown teammates on reload while keeping the squad, target, settings and known teammates', () => {
    const storage = createTestSandboxStorage()
    const config = new ZzzDatabase(1, storage, validation).optConfigs.new({
      levelLow: 42,
    })
    const ownTarget = {
      sheet: 'Anby',
      name: 'BasicAttackTurboVolt_0',
      dim: 'standardDmg',
    } as const
    const keptCond = {
      sheet: 'Nicole',
      src: 'Nicole',
      dst: 'Anby',
      condKey: 'bulletsOrFieldHit',
      condValue: 1,
    } as const
    storage.set('zzz_team_Anby', {
      teammates: [
        { characterKey: 'Anby', optConfigId: config },
        { characterKey: 'FutureAgent', optConfigId: 'missing' },
        { characterKey: 'Nicole' },
      ],
      targetAgent: 'FutureAgent',
      enemyDef: 710,
      enemyStunMultiplier: 200,
      bangboo: {
        key: 'Snap',
        level: 50,
        activeSkill: 8,
        additionalAbility: 3,
        conditionals: [
          { src: 'FutureAgent', condKey: 'superstar', condValue: 1 },
          { src: 'Anby', condKey: 'superstar', condValue: 1 },
        ],
      },
      frames: [
        {
          ref: ownTarget,
          multiplier: 2,
          critMode: 'crit',
          conditionals: [
            {
              sheet: 'FutureAgent',
              src: 'FutureAgent',
              dst: null,
              condKey: 'buff',
              condValue: 1,
            },
            {
              sheet: 'Nicole',
              src: 'Nicole',
              dst: 'FutureAgent',
              condKey: 'bulletsOrFieldHit',
              condValue: 1,
            },
            keptCond,
          ],
          bonusStats: [
            { tag: { q: 'atk_', qt: 'combat' }, value: 0.2, disabled: false },
          ],
          enemyStats: [{ tag: { q: 'resRed_' }, value: 15 }],
        },
      ],
    })
    const loaded = new ZzzDatabase(1, storage, validation).teams.get('Anby')
    expect(loaded).toMatchObject({
      teammates: [
        { characterKey: 'Anby', optConfigId: config },
        { characterKey: 'Nicole', optConfigId: undefined },
      ],
      enemyDef: 710,
      enemyStunMultiplier: 200,
      bangboo: {
        key: 'Snap',
        level: 50,
        activeSkill: 8,
        additionalAbility: 3,
        conditionals: [{ src: 'Anby', condKey: 'superstar', condValue: 1 }],
      },
      frames: [
        {
          ref: ownTarget,
          multiplier: 2,
          critMode: 'crit',
          conditionals: [keptCond],
          bonusStats: [
            { tag: { q: 'atk_', qt: 'combat' }, value: 0.2, disabled: false },
          ],
          enemyStats: [{ tag: { q: 'resRed_' }, value: 15 }],
        },
      ],
    })
    expect(loaded).not.toHaveProperty('targetAgent')

    // Still rejects an unknown owner or more than 3 teammate entries.
    expect(
      teams['validate'](
        {
          teammates: [
            { characterKey: 'FutureAgent' },
            { characterKey: 'Anby' },
          ],
        },
        'FutureAgent' as never
      )
    ).toBeUndefined()
    expect(
      teams['validate'](
        {
          teammates: [
            { characterKey: 'Anby' },
            { characterKey: 'FutureAgent' },
            { characterKey: 'Nicole' },
            { characterKey: 'Billy' },
          ],
        },
        'Anby'
      )
    ).toBeUndefined()
  })

  it('should remove invalid optConfigId on teammate', () => {
    const invalid = {
      teammates: [{ characterKey: mainKey, optConfigId: 'INVALID_ID' }],
      frames: [],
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
      const restored = new ZzzDatabase(1, storage)
      restored.enableFormulaValidation(validation)
      const loaded = restored.teams
      const expected = [
        { ...settings, ref: { ...sharp, ...overlays } },
        { ...settings, ref: sharp },
      ]
      expect(loaded.get(sheet)?.frames).toMatchObject(expected)
      loaded.setTargetHits(
        sheet,
        expected.map(({ ref, multiplier }) => ({
          ref: ref as FormulaRef,
          count: multiplier,
        }))
      )
      loaded.setTargetSettings(sheet, { critMode: settings.critMode })
      loaded.setTargetName(sheet, 'Sharp')
      expect(storage.get(`zzz_team_${sheet}`)).toMatchObject({
        frames: expected,
      })
      expect(
        new ZzzDatabase(1, storage, validation).teams.get(sheet)?.frames
      ).toMatchObject(expected)
    }
  )

  // #404. Only the live squad can tell which source replaces the hit
  // (formula-ui CharCalcProvider.test.tsx), so loading must not clear it.
  it.each([
    ['ref', 5],
    ['tag', 3],
  ] as const)(
    'keeps a combined Abloom target saved as a %s until its squad is opened',
    (shape, version) => {
      const storage = createTestSandboxStorage()
      const hit = { sheet: 'Piper', name: 'abloomDmgInst' }
      const settings = { multiplier: 2.5, critMode: 'crit' } as const
      const ref = { ...hit, dim: 'anomalyDmg' }
      storage.setDBVersion(version)
      storage.set('zzz_team_Piper', {
        teammates: [{ characterKey: 'Piper' }],
        frames: [
          {
            ...settings,
            ...(shape === 'ref'
              ? { ref }
              : {
                  tag: {
                    ...hit,
                    et: 'own',
                    qt: 'formula',
                    q: 'anomalyDmg',
                    attribute: 'physical',
                    damageType1: 'anomaly',
                    damageType2: 'abloom',
                  },
                }),
          },
        ],
      })
      const restored = new ZzzDatabase(1, storage)
      restored.enableFormulaValidation(validation)
      const frame = () => restored.teams.get('Piper')!.frames[0]
      expect(frame()).toMatchObject({ ...settings, ref })
      // Edits made before then, and exports, keep it as well
      restored.teams.setTeammate('Piper', 'Phoenix', 0)
      restored.teams.setTargetSettings('Piper', { critMode: 'avg' })
      expect(frame().ref).toEqual(ref)
      const imported = new ZzzDatabase(
        1,
        createTestSandboxStorage(),
        validation
      )
      importZOOD(imported, restored.exportZOOD(), false, false)
      expect(imported.teams.get('Piper')!.frames[0].ref).toEqual(ref)
    }
  )

  it('clears a combined Abloom target of an Agent who isn’t the main one', () => {
    teams.set('Piper', {
      teammates: [{ characterKey: 'Piper' }, { characterKey: 'Phoenix' }],
      frames: [
        {
          ref: { sheet: 'Phoenix', name: 'abloomDmgInst', dim: 'anomalyDmg' },
          multiplier: 1,
          critMode: 'avg',
          bonusStats: [],
          conditionals: [],
          enemyStats: [],
        },
      ],
      enemyDef: 0,
      enemyStunMultiplier: 1,
    })
    expect(teams.get('Piper')!.frames[0].ref).toBeUndefined()
  })

  it('doesn’t let the combined Abloom hit be picked as a target', () => {
    const ref = { sheet: 'stat', name: 'atk', dim: 'final' } as const
    teams.getOrCreate('Piper')
    teams.setTargetHit('Piper', ref)
    teams.setTargetHit('Piper', {
      sheet: 'Piper',
      name: 'abloomDmgInst',
      dim: 'anomalyDmg',
    })
    expect(teams.get('Piper')!.frames[0].ref).toEqual(ref)
  })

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
      enemyDef: 0,
      enemyStunMultiplier: 1,
    }
    const result = teams['validate'](team, 'Anby')
    expect(result?.frames[0]?.ref).toBeUndefined()
  })

  it('setTargetHit rejects invalid opt targets', () => {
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
      enemyDef: 0,
      enemyStunMultiplier: 1,
    })
    teams.setTargetHit(mainKey, {
      sheet: 'stat',
      name: 'INVALID',
      dim: 'final',
    })
    expect(teams.get(mainKey)?.frames[0]?.ref).toEqual({
      sheet: 'stat',
      name: 'atk',
      dim: 'final',
    })
  })
})

describe('Enemy of a squad', () => {
  const key = 'Anby'
  const preset = { monsterId: 30042, variantId: 31353 }
  const enemy = {
    enemyPreset: { ...preset, level: 50 },
    enemyDef: 710,
    enemyStunMultiplier: 200,
    enemyStats: [
      { tag: { q: 'res_', attribute: 'electric' }, value: 40 },
      { tag: { q: 'resRed_' }, value: 15 },
    ],
  } satisfies TeamEnemy
  function setup() {
    const storage = createTestSandboxStorage()
    const database = new ZzzDatabase(1, storage, validation)
    database.teams.getOrCreate(key)
    return { storage, database, teams: database.teams }
  }

  it('is saved in one write, and survives a reload and an upload', () => {
    const { database, storage, teams } = setup()
    const changes = vi.fn()
    teams.follow(key, changes)
    expect(teams.setEnemy(key, enemy)).toBe(true)
    expect(changes).toHaveBeenCalledTimes(1)
    expect(getTeamEnemy(teams.get(key)!)).toEqual(enemy)

    const reopened = new ZzzDatabase(1, storage, validation)
    expect(getTeamEnemy(reopened.teams.get(key)!)).toEqual(enemy)
    const uploaded = new ZzzDatabase(1, createTestSandboxStorage(), validation)
    importZOOD(
      uploaded,
      JSON.parse(JSON.stringify(database.exportZOOD())),
      true,
      true
    )
    expect(getTeamEnemy(uploaded.teams.get(key)!)).toEqual(enemy)
  })

  it('goes back to exactly what it was, even after edits of single rows', () => {
    const { teams } = setup()
    teams.setTargetSettings(key, { critMode: 'crit' })
    teams.setEnemy(key, enemy)
    const before = getTeamEnemy(teams.get(key)!)
    teams.setEnemyStat(key, { q: 'dazeRes_' }, 5, 0)
    teams.setEnemyStat(key, { q: 'dazeRes_' }, null, 1)
    expect(before).toEqual(enemy)

    const { enemyPreset, ...unnamed } = before
    teams.setEnemy(key, unnamed)
    expect(teams.get(key)).not.toHaveProperty('enemyPreset')
    teams.setEnemy(key, before)
    expect(getTeamEnemy(teams.get(key)!)).toEqual(enemy)
    expect(teams.get(key)!.frames[0].critMode).toBe('crit')
  })

  it('keeps a preset that no table has', () => {
    const { teams } = setup()
    const enemyPreset = { monsterId: 1, variantId: 2 }
    teams.set(key, { enemyPreset })
    expect(teams.get(key)!.enemyPreset).toEqual(enemyPreset)
  })

  it('adds a new enemy stat row without resetting or mutating existing rows', () => {
    const { teams } = setup()
    expect(teams.setEnemyStat(key, { q: 'res_' }, 20)).toBe(true)
    const before = getTeamEnemy(teams.get(key)!).enemyStats
    const firstRow = before[0]

    expect(teams.setEnemyStat(key, { q: 'res_' }, 0)).toBe(true)
    expect(getTeamEnemy(teams.get(key)!).enemyStats).toEqual([
      { tag: { q: 'res_' }, value: 20 },
      { tag: { q: 'res_' }, value: 0 },
    ])

    expect(
      teams.setEnemyStat(key, { q: 'res_', attribute: 'fire' }, -20, 1)
    ).toBe(true)
    expect(getTeamEnemy(teams.get(key)!).enemyStats).toEqual([
      { tag: { q: 'res_' }, value: 20 },
      { tag: { q: 'res_', attribute: 'fire' }, value: -20 },
    ])

    expect(teams.setEnemyStat(key, { q: 'res_' }, null, 0)).toBe(true)
    expect(getTeamEnemy(teams.get(key)!).enemyStats).toEqual([
      { tag: { q: 'res_', attribute: 'fire' }, value: -20 },
    ])

    // Previous snapshot and its row objects stay untouched.
    expect(before).toEqual([{ tag: { q: 'res_' }, value: 20 }])
    expect(firstRow).toEqual({ tag: { q: 'res_' }, value: 20 })

    // Missing or out-of-range indices change nothing.
    expect(teams.setEnemyStat(key, { q: 'res_' }, null)).toBe(false)
    expect(teams.setEnemyStat(key, { q: 'res_' }, 10, 5)).toBe(false)
    expect(getTeamEnemy(teams.get(key)!).enemyStats).toEqual([
      { tag: { q: 'res_', attribute: 'fire' }, value: -20 },
    ])
  })

  it.each([
    null,
    31353,
    {},
    { monsterId: 30042 },
    { monsterId: '30042', variantId: '31353' },
    { monsterId: 30042.5, variantId: 31353 },
    { ...preset, level: 0 },
    { ...preset, level: '50' },
  ])('ignores the malformed preset %j and keeps the values', (enemyPreset) => {
    const { storage } = setup()
    storage.set(`zzz_team_${key}`, {
      teammates: [{ characterKey: key }],
      frames: [{ enemyStats: enemy.enemyStats }],
      enemyDef: 710,
      enemyStunMultiplier: 200,
      enemyPreset,
    })
    const { teams } = new ZzzDatabase(1, storage, validation)
    expect(teams.get(key)).not.toHaveProperty('enemyPreset')
    expect(getTeamEnemy(teams.get(key)!)).toEqual({
      ...enemy,
      enemyPreset: undefined,
    })
  })
})

describe('Bonus stats of a squad', () => {
  const key = 'Anby'

  it('adds a new bonus stat row without resetting or mutating existing rows', () => {
    const database = new ZzzDatabase(1, createTestSandboxStorage(), validation)
    const { teams } = database
    teams.getOrCreate(key)
    const tag = { q: 'dmg_', qt: 'combat' } as const
    expect(teams.setBonusStat(key, tag, 25, false)).toBe(true)
    const before = teams.get(key)!.frames[0].bonusStats
    const firstRow = before[0]

    expect(teams.setBonusStat(key, tag, 0, false)).toBe(true)
    expect(teams.get(key)!.frames[0].bonusStats).toEqual([
      { tag, value: 25, disabled: false },
      { tag, value: 0, disabled: false },
    ])

    expect(
      teams.setBonusStat(key, { ...tag, attribute: 'fire' }, 15, true, 1)
    ).toBe(true)
    expect(teams.get(key)!.frames[0].bonusStats).toEqual([
      { tag, value: 25, disabled: false },
      { tag: { ...tag, attribute: 'fire' }, value: 15, disabled: true },
    ])

    expect(teams.setBonusStat(key, tag, null, false, 0)).toBe(true)
    expect(teams.get(key)!.frames[0].bonusStats).toEqual([
      { tag: { ...tag, attribute: 'fire' }, value: 15, disabled: true },
    ])

    expect(before).toEqual([{ tag, value: 25, disabled: false }])
    expect(firstRow).toEqual({ tag, value: 25, disabled: false })

    expect(teams.setBonusStat(key, tag, null, false)).toBe(false)
    expect(teams.setBonusStat(key, tag, 10, false, 5)).toBe(false)
    expect(teams.get(key)!.frames[0].bonusStats).toEqual([
      { tag: { ...tag, attribute: 'fire' }, value: 15, disabled: true },
    ])
  })
})

describe('Bangboo of a squad', () => {
  const key = 'Anby'
  const snap = {
    key: 'Snap',
    level: 42,
    activeSkill: 7,
    additionalAbility: 2,
    conditionals: [{ src: 'Anby', condKey: 'superstar', condValue: 1 }],
  }
  function setup(bangboo?: unknown) {
    const storage = createTestSandboxStorage()
    storage.set(`zzz_team_${key}`, {
      teammates: [{ characterKey: key }, { characterKey: 'Nicole' }],
      frames: [{ multiplier: 2 }],
      enemyDef: 710,
      ...(bangboo !== undefined && { bangboo }),
    })
    const database = new ZzzDatabase(1, storage, validation)
    return { storage, database, teams: database.teams }
  }

  it('starts at the highest levels, and survives a reload and an upload', () => {
    const { database, storage, teams } = setup()
    expect(teams.get(key)).not.toHaveProperty('bangboo')
    teams.setBangboo(key, 'Snap')
    expect(teams.get(key)!.bangboo).toEqual({
      key: 'Snap',
      level: 60,
      activeSkill: 10,
      additionalAbility: 5,
      conditionals: [],
    })
    teams.setBangbooLevels(key, { level: 42, activeSkill: 7 })
    teams.setBangbooLevels(key, { additionalAbility: 2 })
    teams.setBangbooConditional(key, 'Anby', 'superstar', 1)
    expect(teams.get(key)!.bangboo).toEqual(snap)

    const reopened = new ZzzDatabase(1, storage, validation)
    expect(reopened.teams.get(key)!.bangboo).toEqual(snap)
    const uploaded = new ZzzDatabase(1, createTestSandboxStorage(), validation)
    importZOOD(
      uploaded,
      JSON.parse(JSON.stringify(database.exportZOOD())),
      true,
      true
    )
    expect(uploaded.teams.get(key)!.bangboo).toEqual(snap)

    teams.setBangboo(key, null)
    expect(teams.get(key)).not.toHaveProperty('bangboo')
  })

  it('keeps nothing of a Bangboo when another one replaces it', () => {
    const { storage, teams } = setup(snap)
    teams.setBangboo(key, 'Knightboo')
    const knightboo = {
      key: 'Knightboo',
      level: 60,
      activeSkill: 10,
      additionalAbility: 5,
      conditionals: [],
    }
    expect(teams.get(key)!.bangboo).toEqual(knightboo)
    // A setting of the first one is unknown to the second.
    teams.setBangbooConditional(key, 'Anby', 'superstar', 1)
    teams.setBangbooConditional(key, 'Anby', 'knightsStar', 1)
    const reopened = new ZzzDatabase(1, storage, validation)
    expect(reopened.teams.get(key)!.bangboo).toEqual({
      ...knightboo,
      conditionals: [{ src: 'Anby', condKey: 'knightsStar', condValue: 1 }],
    })
  })

  it('writes nothing for a value that is already set', () => {
    const { teams } = setup(snap)
    const changes = vi.fn()
    teams.follow(key, changes)
    teams.setBangboo(key, 'Snap')
    teams.setBangbooConditional(key, 'Anby', 'superstar', 1)
    teams.setBangbooConditional(key, 'Nicole', 'superstar', 0)
    expect(changes).not.toHaveBeenCalled()
    expect(teams.get(key)!.bangboo).toEqual(snap)
  })

  it('keeps the settings of an Agent who leaves the squad', () => {
    const { teams } = setup(snap)
    teams.setBangbooConditional(key, 'Nicole', 'superstar', 1)
    teams.setTeammate(key, 'Ben', 0)
    teams.setBangbooConditional(key, 'Anby', 'superstar', 0)
    expect(teams.get(key)!.bangboo!.conditionals).toEqual([
      { src: 'Nicole', condKey: 'superstar', condValue: 1 },
    ])
  })

  it.each(['Snap', null, {}, { ...snap, key: 'Unknown' }])(
    'drops the unknown Bangboo %j and keeps the squad',
    (bangboo) => {
      const { teams } = setup(bangboo)
      const team = teams.get(key)!
      expect(team).not.toHaveProperty('bangboo')
      expect(team.teammates).toHaveLength(2)
      expect(team).toMatchObject({ enemyDef: 710, frames: [{ multiplier: 2 }] })
    }
  )

  it('corrects broken levels and settings', () => {
    const [setting] = snap.conditionals
    const { teams } = setup({
      key: 'Snap',
      level: 99,
      activeSkill: 0,
      additionalAbility: '3',
      conditionals: [
        { ...setting, condValue: 5 },
        setting,
        { ...setting, src: 'Nobody' },
        { ...setting, src: 'Nicole', condValue: 0 },
        { ...setting, src: 'Nicole', condKey: 'unknown' },
      ],
    })
    expect(teams.get(key)!.bangboo).toEqual({
      key: 'Snap',
      level: 60,
      activeSkill: 1,
      additionalAbility: 5,
      conditionals: [setting],
    })
    const broken = setup({ ...snap, conditionals: 'none' })
    expect(broken.teams.get(key)!.bangboo).toEqual({
      ...snap,
      conditionals: [],
    })
  })

  it('checks its settings when the formula catalog arrives later', () => {
    const setting = { src: 'Anby', condKey: 'unknown', condValue: 1 }
    const { storage } = setup({
      ...snap,
      conditionals: [setting, ...snap.conditionals],
    })
    const database = new ZzzDatabase(1, storage)
    expect(database.needsFormulaValidation).toBe(true)
    expect(database.enableFormulaValidation(validation)).toBe(true)
    expect(database.teams.get(key)!.bangboo).toEqual(snap)
  })

  it('creates an unsaved squad on its first real edit and ignores no-ops', () => {
    const storage = createTestSandboxStorage()
    const database = new ZzzDatabase(1, storage, validation)
    expect(database.teams.setBangboo('Billy', null)).toBe(false)
    expect(database.teams.get('Billy')).toBeUndefined()
    expect(storage.getString('zzz_team_Billy')).toBeUndefined()

    expect(database.teams.set('Billy', { enemyDef: 700 })).toBe(true)
    expect(database.teams.get('Billy')).toMatchObject({
      teammates: [{ characterKey: 'Billy' }],
      enemyDef: 700,
    })
    expect(storage.getString('zzz_team_Billy')).toContain('"enemyDef":700')
  })
})
