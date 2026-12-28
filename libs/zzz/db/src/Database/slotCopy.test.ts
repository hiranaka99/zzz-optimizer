import {
  createTestSandboxStorage,
  DBLocalStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import {
  compressToB64Gzip,
  objKeyMap,
  unzipFromB64Gzip,
} from '@genshin-optimizer/common/util'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import type { IDisc, IWengine } from '@genshin-optimizer/zzz/schema'
import { ZzzDatabase } from './Database'
import { createOptConfig } from './defaultOptConfig'
import {
  deleteData,
  openCopy,
  parseSlotCopyHeader,
  replaceWith,
  slotCopyHeader,
} from './slotCopy'
import { isUntouched } from './untouched'
import { previewZOOD } from './upload'
import { upload } from './uploadTestUtils'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

const disc: IDisc = {
  setKey: 'SwingJazz',
  rarity: 'S',
  level: 9,
  slotKey: '1',
  mainStatKey: 'hp',
  substats: [
    { key: 'atk', upgrades: 2 },
    { key: 'crit_', upgrades: 1 },
    { key: 'def', upgrades: 1 },
  ],
  location: '',
  lock: false,
  trash: false,
}
const engine: IWengine = {
  key: 'SteamOven',
  level: 50,
  modification: 4,
  phase: 2,
  location: '',
  lock: false,
}

/** Something in every part of the export, with values other than the defaults. */
function fill(db: ZzzDatabase) {
  db.accountData.receive({
    version: 1,
    gameVersion: '3.4',
    items: [{ id: 100, count: 5 }],
    pullHistory: {
      channels: [{ type: 2, readAt: 6 }],
      pulls: [{ id: '7', channelType: 2, itemId: 1011, rank: 3, time: 5 }],
    },
  })
  db.chars.set('Billy', { key: 'Billy', level: 41, core: 3, mindscape: 2 })
  db.chars.set('Anby', { key: 'Anby', level: 50, basic: 7, potential: 1 })
  const discIds = [
    { ...disc, location: 'Anby' as const, lock: true },
    { ...disc, trash: true },
    // Identical copies must not be merged.
    { ...disc, trash: true },
    { ...disc, slotKey: '2' as const, mainStatKey: 'atk' as const },
  ].map((disc) => db.discs.new({ ...disc, substats: disc.substats.slice(1) }))
  const wengineIds = [
    { ...engine, location: 'Billy' as const, lock: true },
    engine,
    engine,
  ].map((engine) => db.wengines.new(engine))
  // IDs with gaps, as after deleting gear.
  db.discs.remove(discIds[1])
  db.wengines.remove(wengineIds[1])

  const builds = [
    {
      value: 7.5,
      secondValue: 950,
      wengineId: wengineIds[2],
      discIds: {
        ...objKeyMap(allDiscSlotKeys, () => undefined),
        '1': discIds[2],
        '2': discIds[3],
      },
    },
  ]
  const conditionals = [
    {
      sheet: 'Anby',
      src: 'Anby',
      dst: null,
      condKey: 'someCond',
      condValue: 1,
    },
  ] as const
  const target = { sheet: 'stat', name: 'atk', dim: 'final' } as const
  const generatedBuildListId = db.generatedBuildList.new({
    buildDate: 1234,
    builds,
    target,
    targetLabel: 'ATK',
    critMode: 'crit',
    conditionals: [...conditionals],
    partial: true,
    secondStat: { q: 'def', qt: 'initial' },
    targetAgent: 'Billy',
  })
  const optConfigId = db.optConfigs.new({
    statFilters: [
      { tag: { q: 'hp' }, value: 100, isMax: true, disabled: true },
    ],
    maxBuildsToShow: 10,
    secondStat: { q: 'anomProf', qt: 'final' },
    levelLow: 3,
    slot4: ['atk_'],
    setFilter4: ['SwingJazz'],
    allowRainbow: true,
    useEquipped: true,
    optWengine: true,
    wEngineTypes: ['stun'],
    generatedBuildListId,
  })
  const [{ value: _, secondValue: __, ...gear }] = builds
  db.generatedBuildList.saveBuild({
    agent: 'Anby',
    name: 'For bosses',
    gear,
    search: { target, targetLabel: 'ATK', buildDate: 1234 },
  })
  // A Before copy, with an empty W-Engine slot.
  db.generatedBuildList.new({
    agent: 'Billy',
    name: '',
    savedDate: 5678,
    automatic: true,
    buildDate: 0,
    builds: [{ value: 0, discIds: gear.discIds }],
  })
  // Without a squad that uses it.
  db.optConfigs.new({ levelLow: 6 })
  db.teams.set('Billy', { teammates: [{ characterKey: 'Billy' }] })
  db.teams.set('Anby', {
    teammates: [
      { characterKey: 'Anby', optConfigId },
      { characterKey: 'Billy' },
    ],
    enemyDef: 800,
    enemyStunMultiplier: 200,
    enemyPreset: { monsterId: 5, variantId: 6, level: 70 },
    targetAgent: 'Billy',
    frames: [
      {
        ref: target,
        multiplier: 2,
        critMode: 'nonCrit',
        bonusStats: [
          { tag: { q: 'atk', qt: 'combat' }, value: 50, disabled: true },
        ],
        conditionals: [...conditionals],
        enemyStats: [{ tag: { q: 'res_', attribute: 'fire' }, value: 0.2 }],
        description: 'First hit',
      },
    ],
  })
  db.charMeta.set('Anby', {
    description: 'My note',
    collapsedOptCategories: ['disc'],
    keepGear: true,
  })
  db.displayCharacter.set({ sortType: 'name', attribute: ['fire'] })
  db.displayDisc.set({ sortType: 'level', ascending: true })
  db.displayWengine.set({ specialty: ['stun'], showInventory: false })
  db.dbMeta.set({ name: 'Mine 🎵', optCharKey: 'Anby', lastEdit: 1000 })
}

const newActive = () => new ZzzDatabase(1, new DBLocalStorage(localStorage))
const content = (db: ZzzDatabase) => JSON.parse(JSON.stringify(db.exportZOOD()))
const reload = () => newActive()
/** What the active slot stores, also if an export would leave it out. */
const records = () =>
  Object.fromEntries(
    Object.entries(localStorage).filter(
      ([key]) => !/^zzz_(extraDatabase|slotAccount)/.test(key)
    )
  )

async function uploadTo(db: ZzzDatabase, data: object) {
  const { importedDatabase } = previewZOOD(db, upload(data), false, false)
  expect(await replaceWith(db, importedDatabase)).toBe(true)
  return importedDatabase
}

async function restore(db: ZzzDatabase) {
  const next = await openCopy(db, slotCopyHeader(db.dbIndex)!)
  expect(await replaceWith(db, next!)).toBe(true)
  return next!
}

/** Everything that an upload can bring. */
const other = {
  discs: [{ ...disc, id: 'zzz_disc_0', slotKey: '3', mainStatKey: 'def' }],
  wengines: [{ ...engine, id: 'zzz_wengine_0', key: 'TheVault' }],
  characters: [{ key: 'Nicole', level: 10 }],
  teams: [
    {
      id: 'Nicole',
      teammates: [{ characterKey: 'Nicole', optConfigId: 'zzz_optConfig_0' }],
    },
  ],
  optConfigs: [{ id: 'zzz_optConfig_0', levelLow: 9 }],
  charMetas: [{ id: 'Nicole', description: 'Theirs' }],
  dbMeta: { name: 'Uploaded' },
}

const exportedParts = [
  'accountData',
  'characters',
  'discs',
  'wengines',
  'charMetas',
  'generatedBuildList',
  'optConfigs',
  'teams',
  'dbMeta',
  'display_disc',
  'display_character',
  'display_wengine',
]

it.each([
  ['with', validation],
  ['without', undefined],
])(
  'restores every kind of data and drops what only the upload brought (%s the formulas loaded)',
  async (_, formulas) => {
    const db = new ZzzDatabase(1, new DBLocalStorage(localStorage), formulas)
    fill(db)
    const before = content(db)
    const stored = records()
    // A new kind of data has to be added to `fill`.
    expect(Object.keys(before).sort()).toEqual(
      ['format', 'dbVersion', 'source', 'version', ...exportedParts].sort()
    )
    const empty = content(new ZzzDatabase(1, createTestSandboxStorage()))
    for (const part of exportedParts)
      expect(before[part]).not.toEqual(empty[part])

    const uploaded = await uploadTo(db, other)
    expect(uploaded.chars.keys).toContain('Nicole')
    expect(parseSlotCopyHeader(slotCopyHeader(1)!)).toEqual({
      date: expect.any(Number),
      numChar: 2,
      numDiscs: 3,
      numWengines: 2,
    })
    const after = content(uploaded)
    const restored = await restore(uploaded)
    expect(content(restored)).toEqual(before)
    expect(records()).toEqual(stored)
    expect(content(reload())).toEqual(before)
    const backup = new SandboxStorage(ZzzDatabase.loadBackup(1))
    expect(content(new ZzzDatabase(1, backup))).toEqual(before)
    expect(restored.chars.get('Anby')?.equippedDiscs['1']).toBe('zzz_disc_0')

    expect(content(await restore(restored))).toEqual(after)
    expect(content(reload())).toEqual(after)
  }
)

it('restores every kind of data after a delete, which leaves none of it in the slot', async () => {
  const db = newActive()
  fill(db)
  const before = content(db)
  const stored = records()
  const deleted = (await deleteData(db)) as ZzzDatabase
  expect(isUntouched(deleted)).toBe(true)
  const empty = content(new ZzzDatabase(1, createTestSandboxStorage()))
  const lastEdit = expect.any(Number)
  for (const slot of [
    deleted,
    reload(),
    new ZzzDatabase(1, new SandboxStorage(ZzzDatabase.loadBackup(1))),
  ])
    expect(content(slot)).toEqual({
      ...empty,
      dbMeta: { ...empty.dbMeta, lastEdit },
    })
  expect(Object.keys(records()).sort()).toEqual([
    'zzz_accountData',
    'zzz_dbIndex',
    'zzz_dbMeta',
    'zzz_db_ver',
    'zzz_display_character',
    'zzz_display_disc',
    'zzz_display_wengine',
    'zzz_pullHistory',
  ])
  expect(content(await restore(deleted))).toEqual(before)
  expect(records()).toEqual(stored)
  expect(content(reload())).toEqual(before)
})

it('migrates a copy in an older format', async () => {
  const db = newActive()
  fill(db)
  // Version 5 used index 4 for this hit (movedHits.ts).
  const hit = {
    sheet: 'Billy',
    name: 'BasicAttackFullFirepower_4',
    dim: 'standardDmg',
  } as const
  db.teams.setTargetHit('Billy', hit)
  const uploaded = await uploadTo(db, other)
  const [header, packed] = localStorage
    .getItem('zzz_extraDatabaseCopy_1')!
    .split('\n')
  const data = JSON.parse(unzipFromB64Gzip(packed))
  data.dbVersion = 5
  localStorage.setItem(
    'zzz_extraDatabaseCopy_1',
    `${header}\n${compressToB64Gzip(data)}`
  )
  const restored = await restore(uploaded)
  expect(restored.teams.get('Billy')?.frames[0].ref).toEqual({
    ...hit,
    name: 'BasicAttackFullFirepower_5',
  })
})

/** What the app creates by itself when a page of Anby is opened. */
function openAnby(db: ZzzDatabase) {
  db.chars.getOrCreate('Anby')
  db.teams.getOrCreate('Anby')
  createOptConfig(db, 'Anby')
}

it.each<[string, (db: ZzzDatabase) => unknown]>([
  ['a note', (db) => db.charMeta.set('Anby', { description: 'My note' })],
  ['an Agent with a level', (db) => db.chars.set('Anby', { level: 59 })],
  ['a squad with a teammate', (db) => db.teams.setTeammate('Anby', 'Billy', 0)],
  ['a squad with an enemy', (db) => db.teams.set('Anby', { enemyDef: 800 })],
  [
    'search settings',
    (db) => db.optConfigs.set(db.optConfigs.keys[0], { levelLow: 3 }),
  ],
  ['search settings of no squad', (db) => db.optConfigs.new()],
  [
    'saved results',
    (db) =>
      db.optConfigs.newOrSetGeneratedBuildList(db.optConfigs.keys[0], {
        buildDate: 1,
        builds: [],
      }),
  ],
  [
    'results of no squad',
    (db) => db.generatedBuildList.new({ buildDate: 1, builds: [] }),
  ],
  ['a disc', (db) => db.discs.new(disc)],
  ['a W-Engine', (db) => db.wengines.new(engine)],
])('copies a slot in which the player only added %s', async (_, edit) => {
  const db = newActive()
  openAnby(db)
  edit(db)
  const before = content(db)
  const uploaded = await uploadTo(db, other)
  expect(content(await restore(uploaded))).toEqual(before)
})

it('keeps the copy of a deleted database if the slot only has what the app creates by itself', async () => {
  const db = newActive()
  fill(db)
  const before = content(db)
  await deleteData(db)
  const copy = slotCopyHeader(1)
  expect(copy).toBeDefined()
  openAnby(reload())
  const opened = reload()
  expect(opened.chars.size).toBe(1)
  expect(opened.teams.size).toBe(1)
  expect(opened.optConfigs.size).toBe(1)
  const uploaded = await uploadTo(opened, other)
  expect(slotCopyHeader(1)).toBe(copy)
  expect(content(await restore(uploaded))).toEqual(before)
})

it('makes no copy of an empty slot', async () => {
  await uploadTo(newActive(), other)
  expect(slotCopyHeader(1)).toBeUndefined()
})

it('keeps the copy of Live Import and brings back no account link', async () => {
  const storage = new DBLocalStorage(localStorage)
  fill(new ZzzDatabase(1, storage))
  storage.set('zzz_liveImport', {
    slot: 1,
    accountId: 'europe:1',
    runId: 'run',
    captureSession: 1,
    seq: 1,
  })
  storage.set('zzz_liveImport_ids', { 'disc:1': 'zzz_disc_0' })
  storage.setString('zzzLiveImportBackup_1', '"original"')
  const db = newActive()
  expect(db.liveImport.accountId).toBe('europe:1')
  const restored = await restore(await uploadTo(db, other))
  expect(restored.liveImport.accountId).toBeUndefined()
  expect(reload().liveImport.accountId).toBeUndefined()
  expect(Object.keys(localStorage)).not.toContain('zzz_liveImport')
  expect(Object.keys(localStorage)).not.toContain('zzz_liveImport_ids')
  expect(localStorage.getItem('zzzLiveImportBackup_1')).toBe('"original"')
})
