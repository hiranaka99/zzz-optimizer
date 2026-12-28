import { SandboxStorage } from '@genshin-optimizer/common/database'
import { objKeyMap } from '@genshin-optimizer/common/util'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '../Database'
import {
  type LiveImportChoices,
  trackInventory,
  validatedDelta,
  validatedSnapshot,
} from '../index'
import { deleteData, replaceWith } from '../slotCopy'
import { previewZOOD } from '../upload'
import { stopClock } from '../uploadTestUtils'

import { loadLiveImport } from './storage'

beforeAll(loadLiveImport)

// Synthetic inventory from ZZZ-Fetcher 0cc4715, contracts/live-import/v1
// examples 01 and 04. Duplicate IDs below represent separate physical copies.
const disc = {
  id: 'disc:103',
  setKey: 'SwingJazz',
  slotKey: '6',
  level: 0,
  rarity: 'S',
  mainStatKey: 'enerRegen_',
  location: '',
  substats: [
    { key: 'atk_' as const, upgrades: 1 },
    { key: 'crit_' as const, upgrades: 1 },
    { key: 'hp_' as const, upgrades: 1 },
  ],
} as const
const engine = {
  id: 'wengine:56',
  key: 'DemaraBatteryMarkII',
  level: 50,
  modification: 4,
  phase: 2,
  location: '',
} as const
const anby = {
  id: 'Anby',
  key: 'Anby',
  specialty: 'stun',
  level: 50,
  promotion: 4,
  mindscape: 6,
  core: 4,
  basic: 9,
  special: 9,
  dodge: 8,
  chain: 9,
  assist: 7,
} as const
const snapshot = {
  protocolVersion: 1,
  type: 'snapshot',
  runId: 'run-1',
  captureSession: 1,
  seq: 1,
  account: {
    status: 'verified',
    id: 'America:10000001',
    region: 'America',
    uid: 10000001,
  },
  agents: [anby],
  discs: [disc, { ...disc, id: 'disc:104' }],
  wengines: [engine, { ...engine, id: 'wengine:57' }],
}
const slot6 = (id: string) =>
  objKeyMap(allDiscSlotKeys, (slot) => (slot === '6' ? id : undefined))

function setup() {
  const db = new ZzzDatabase(1, new SandboxStorage())
  function copy(lock: boolean) {
    const discId = db.discs.new({
      ...disc,
      substats: [...disc.substats],
      lock,
      trash: !lock,
    })
    const wengineId = db.wengines.new({ ...engine, lock })
    return { discId, wengineId }
  }
  const first = copy(true)
  const second = copy(false)
  const list = db.generatedBuildList.new({
    buildDate: 12345,
    builds: [first, second].map(({ discId, wengineId }) => ({
      value: 100,
      wengineId,
      discIds: slot6(discId),
    })),
  })
  const choices = {
    'disc:103': second.discId,
    'disc:104': first.discId,
    'wengine:56': second.wengineId,
    'wengine:57': first.wengineId,
  }
  return { db, first, second, choices, list }
}

type Choices = LiveImportChoices | 'auto' | 'mirror'

function previewFor(
  db: ZzzDatabase,
  choices: Choices,
  input: unknown = snapshot
) {
  const review = db.liveImport.preview(input, choices)
  if (typeof review === 'string') throw Error(review)
  return review
}

function approve(
  db: ZzzDatabase,
  choices: Choices = {},
  input: unknown = snapshot
) {
  const review = previewFor(db, choices, input)
  expect(db.liveImport.apply(input, review)).toBe('applied')
}

it('matches upgrades and identical copies automatically, then tracks the linked IDs across logins', () => {
  const { db, first, second } = setup()
  const original = db.exportZOOD()
  const input = {
    ...snapshot,
    wengines: [{ ...engine, phase: 5 }, snapshot.wengines[1]],
  }
  const review = previewFor(db, 'auto', input)
  expect(review.ready).toBe(true)
  expect(db.exportZOOD()).toEqual(original)
  expect(db.liveImport.apply(input, review)).toBe('applied')
  expect(db.wengines.size).toBe(2)
  expect(db.discs.size).toBe(2)
  const upgraded = db.wengines.values.find((item) => item.phase === 5)!
  expect([first.wengineId, second.wengineId]).toContain(upgraded.id)
  const restored = new ZzzDatabase(1, db.storage)
  expect(
    restored.liveImport.apply({
      ...input,
      runId: 'run-2',
      wengines: [{ ...input.wengines[0], location: 'Anby' }],
    })
  ).toBe('applied')
  expect(restored.wengines.size).toBe(1)
  expect(restored.wengines.get(upgraded.id)).toMatchObject({
    phase: 5,
    location: 'Anby',
  })
})

// Only rolls are sent, so correcting the value of a roll (#833) must not change a
// disc.
it('recognizes A-Rank and B-Rank discs by their rolls and leaves them as they are', () => {
  const discs = [
    {
      ...disc,
      id: 'disc:201',
      rarity: 'A' as const,
      level: 12,
      substats: [
        { key: 'hp' as const, upgrades: 4 },
        { key: 'atk' as const, upgrades: 1 },
        { key: 'pen' as const, upgrades: 1 },
        { key: 'def' as const, upgrades: 1 },
      ],
    },
    {
      ...disc,
      id: 'disc:202',
      rarity: 'B' as const,
      level: 9,
      substats: [
        { key: 'atk' as const, upgrades: 2 },
        { key: 'hp' as const, upgrades: 1 },
        { key: 'pen' as const, upgrades: 1 },
        { key: 'def' as const, upgrades: 1 },
      ],
    },
  ]
  const db = new ZzzDatabase(1, new SandboxStorage())
  for (const { id: _, ...stored } of discs)
    db.discs.new({ ...stored, lock: true, trash: false })
  const before = db.discs.values
  const input = { ...snapshot, agents: [], wengines: [], discs }
  approve(db, 'auto', input)
  expect(db.discs.values).toEqual(before)
})

it('breaks automatic match ties by ID independent of the system locale', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  for (const id of ['zzz_wengine_a', 'zzz_wengine_Z'])
    db.wengines.set(id, { ...engine, lock: false })
  const review = previewFor(db, 'auto')
  expect(review.wengines.map((row) => row.decision)).toEqual([
    { kind: 'match', localId: 'zzz_wengine_Z' },
    { kind: 'match', localId: 'zzz_wengine_a' },
  ])
})

it('matches Housekeeper to its closest phase and reserves the two unchanged copies', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  const housekeeper = {
    ...engine,
    key: 'Housekeeper',
    level: 1,
    modification: 0,
  } as const
  for (let i = 0; i < 5; i++)
    db.wengines.new({ ...housekeeper, phase: 1, lock: false })
  const original = db.wengines.new({ ...housekeeper, lock: true })
  const inventory = {
    ...snapshot,
    wengines: [5, 1, 1].map((phase, i) => ({
      ...housekeeper,
      id: `wengine:${i + 1}`,
      phase,
    })),
  }
  approve(db, 'mirror', inventory)
  expect(db.wengines.values.map((w) => w.phase).sort()).toEqual([1, 1, 5])
  expect(db.wengines.get(original)).toMatchObject({ phase: 5, lock: true })
  expect(JSON.parse(db.liveImport.backupJSON()!).wengines).toHaveLength(6)
})

it('mirrors 1823 engines to 172 and can restore the original gear and builds in an empty slot', () => {
  const { db, list, first, second } = setup()
  for (let i = 2; i < 1823; i++) db.wengines.new({ ...engine, lock: false })
  const inventory = {
    ...snapshot,
    wengines: Array.from({ length: 172 }, (_, i) => ({
      ...engine,
      id: `wengine:${i + 1}`,
      phase: i === 0 ? 5 : 2,
    })),
  }
  approve(db, 'mirror', inventory)
  expect(db.wengines.size).toBe(172)
  expect(db.wengines.values.filter((item) => item.phase === 5)).toHaveLength(1)
  const backup = JSON.parse(db.liveImport.backupJSON()!)
  const empty = new ZzzDatabase(2, new SandboxStorage())
  const { importedDatabase } = previewZOOD(empty, backup, false, false)
  expect(importedDatabase.wengines.size).toBe(1823)
  expect(importedDatabase.discs.size).toBe(2)
  expect(
    importedDatabase.generatedBuildList
      .get(list)
      ?.builds.map((b) => [b.wengineId, b.discIds['6']])
  ).toEqual([
    [first.wengineId, first.discId],
    [second.wengineId, second.discId],
  ])
  expect(importedDatabase.liveImport.accountId).toBeUndefined()
})

it('mirrors only the linked slot and keeps a restorable copy of the pre-link inventory', () => {
  const { db, list } = setup()
  const before = db.exportZOOD()
  const review = previewFor(db, 'mirror', next)
  expect(db.liveImport.hasBackup).toBe(false)
  expect(db.liveImport.apply(next, review)).toBe('applied')
  expect(db.wengines.size).toBe(1)
  expect(db.discs.size).toBe(1)
  expect(db.generatedBuildList.get(list)?.builds).toHaveLength(2)
  const restored = new ZzzDatabase(1, db.storage)
  expect(JSON.parse(restored.liveImport.backupJSON()!)).toEqual(
    JSON.parse(JSON.stringify(before))
  )
  restored.wengines.new({ ...engine, lock: false })
  expect(restored.liveImport.apply({ ...next, seq: 3 })).toBe('applied')
  expect(restored.wengines.size).toBe(1)
  expect(restored.liveImport.backupJSON()).toBe(JSON.stringify(before))
})

it.each([false, true])(
  'rolls back the backup and inventory if the final link write fails (ID restore fails: %s)',
  (failRestore) => {
    const { db } = setup()
    const before = db.exportZOOD()
    const review = previewFor(db, 'mirror', next)
    const write = db.storage.set.bind(db.storage)
    const remove = db.storage.remove.bind(db.storage)
    vi.spyOn(db.storage, 'set').mockImplementation((key, value) => {
      if (key === 'zzz_liveImport') throw Error('link write failed')
      write(key, value)
    })
    vi.spyOn(db.storage, 'remove').mockImplementation((key) => {
      if (failRestore && key === 'zzz_liveImport_ids')
        throw Error('restore failed')
      remove(key)
    })

    expect(db.liveImport.apply(next, review)).toBe('failed')
    expect(db.storage.getString('zzz_liveImport_ids') !== undefined).toBe(
      failRestore
    )
    expect(db.liveImport.hasBackup).toBe(false)
    expect(db.liveImport.accountId).toBeUndefined()
    expect(new ZzzDatabase(1, db.storage).exportZOOD()).toEqual(before)
  }
)

it('does not mirror if the first backup cannot be saved', () => {
  const { db } = setup()
  const before = db.exportZOOD()
  const review = previewFor(db, 'mirror', next)
  vi.spyOn(db.storage, 'set').mockImplementationOnce(() => {
    throw Error('full')
  })
  expect(db.liveImport.apply(next, review)).toBe('failed')
  expect(db.exportZOOD()).toEqual(before)
  expect(db.liveImport.accountId).toBeUndefined()
  expect(db.liveImport.hasBackup).toBe(false)
})

it('retains the candidate lists and untouched decisions while revising a multi-engine review', () => {
  const { db, first, second } = setup()
  const other = db.wengines.new({ ...engine, key: 'Housekeeper', lock: false })
  const input = validatedSnapshot.parse({
    ...snapshot,
    wengines: [
      ...snapshot.wengines,
      { ...engine, key: 'Housekeeper', id: 'wengine:58' },
    ],
  })
  const before = previewFor(db, {}, input)
  const after = previewFor(db, { [engine.id]: first.wengineId }, input)
  expect(after.wengines[0].candidates).toEqual([
    second.wengineId,
    first.wengineId,
  ])
  expect(after.wengines[0].candidates).toBe(before.wengines[0].candidates)
  expect(after.wengines[2]).toBe(before.wengines[2])
  expect(after.wengines[2].decision).toEqual({ kind: 'match', localId: other })
  expect(after.discs).toBe(before.discs)
  expect(after.conflicts.map(({ id }) => id)).toEqual([
    'disc:103',
    'disc:104',
    'wengine:56',
    'wengine:57',
  ])
  expect(after.conflicts).toBe(before.conflicts)
  expect(before.wengines[0].decision.kind).toBe('unresolved')
  db.wengines.remove(first.wengineId)
  expect(db.liveImport.preview(input, { [engine.id]: first.wengineId })).toBe(
    'invalid-choice'
  )
})

it('requires explicit one-to-one choices for lookalikes and leaves cancellation isolated', () => {
  const { db, first, second, choices } = setup()
  const before = db.exportZOOD()
  const preview = db.liveImport.preview(snapshot)
  expect(preview).toMatchObject({
    accountId: snapshot.account.id,
    slot: 1,
    ready: false,
    discs: snapshot.discs.map(({ id }) => ({
      id,
      candidates: expect.arrayContaining([first.discId, second.discId]),
    })),
    wengines: snapshot.wengines.map(({ id }) => ({
      id,
      candidates: expect.arrayContaining([first.wengineId, second.wengineId]),
    })),
  })
  expect(
    db.liveImport.preview(snapshot, { ...choices, 'disc:104': second.discId })
  ).toBe('invalid-choice')
  expect(db.liveImport.preview(snapshot, choices)).toMatchObject({
    ready: true,
  })
  db.liveImport.cancel()
  expect(db.exportZOOD()).toEqual(before)
  expect(new ZzzDatabase(1, db.storage).liveImport.accountId).toBeUndefined()
})

it('refuses incomplete or invalid inventories instead of repairing rows during review', () => {
  const { db } = setup()
  for (const change of [
    { discs: undefined },
    { wengines: null },
    { agents: undefined },
    { state: 'out_of_date' },
    { captureSession: 0 },
    { seq: 1.5 },
    { account: { ...snapshot.account, status: 'unverifiable' } },
    { account: { ...snapshot.account, uid: 42 } },
    { discs: [{ ...disc, location: 'Nekomata' }] },
  ])
    expect(
      db.liveImport.preview({ ...snapshot, ...change }),
      JSON.stringify(change)
    ).toBe('invalid')
})

const delta = {
  protocolVersion: 1,
  type: 'delta',
  runId: snapshot.runId,
  captureSession: 1,
  account: snapshot.account,
  baseSeq: 1,
  seq: 2,
}

it('rejects malformed rows in complete inventories and single updates', () => {
  const { db } = setup()
  for (const change of [
    { discs: [disc, disc] },
    { wengines: [engine, engine] },
    { agents: [anby, anby] },
    { discs: snapshot.discs.map((d) => ({ ...d, location: 'Anby' })) },
    { wengines: snapshot.wengines.map((w) => ({ ...w, location: 'Anby' })) },
    ...[
      { id: 'disc:01' },
      { unknown: true },
      { lock: 0 },
      { level: 2.5 },
      { level: 15 },
      { mainStatKey: 'hp' },
      { substats: [...disc.substats, disc.substats[0]] },
      {
        substats: [
          { ...disc.substats[0], extra: 1 },
          ...disc.substats.slice(1),
        ],
      },
      { mainStatKey: 'atk_' },
    ].map((patch) => ({ discs: [{ ...disc, ...patch }] })),
    ...[
      { id: 'wengine:-1' },
      { extra: 1 },
      { modification: 0 },
      { level: 61 },
      { phase: 6 },
    ].map((patch) => ({ wengines: [{ ...engine, ...patch }] })),
    ...[
      { id: 'Nekomata' },
      { unknown: false },
      { promotion: 0 },
      { core: 6 },
      { basic: 12 },
      { potential: -1 },
      { potential: 0.1 },
    ].map((patch) => ({ agents: [{ ...anby, ...patch }] })),
  ]) {
    const message = JSON.stringify(change)
    expect(db.liveImport.preview({ ...snapshot, ...change }), message).toBe(
      'invalid'
    )
    const [section, upsert] = Object.entries(change)[0]
    expect(
      validatedDelta.safeParse({ ...delta, [section]: { upsert } }).success,
      message
    ).toBe(false)
  }
})

it('distinguishes unknown catalog keys from an incorrect specialty', () => {
  const { db, choices } = setup()
  const unknown = { ...anby, id: 'MadeUpAgent12', key: 'MadeUpAgent12' }
  const cases = [
    ['agents', unknown, 'unknown'],
    ['agents', { ...anby, specialty: 'attack' }, 'invalid'],
    ['discs', { ...disc, setKey: 'bad' }, 'unknown'],
    ['wengines', { ...engine, key: 'bad' }, 'unknown'],
  ] as const
  for (const [section, row, expected] of cases)
    expect(db.liveImport.preview({ ...snapshot, [section]: [row] })).toBe(
      expected
    )

  approve(db, choices)
  // Only a delta can name a location without also including its Agent.
  for (const [section, row, expected] of [
    ...cases,
    ['discs', { ...disc, location: unknown.key }, 'unknown'],
  ] as const) {
    const update = validatedDelta.parse({
      ...delta,
      [section]: { upsert: [row] },
    })
    expect(db.liveImport.applyDelta(update), JSON.stringify(row)).toBe(expected)
  }
})

const next = {
  ...snapshot,
  seq: 2,
  agents: [
    { ...anby, level: 60, promotion: 5, core: 6, basic: 11, special: 12 },
  ],
  discs: [
    {
      ...disc,
      level: 15,
      location: 'Anby',
      substats: [
        { key: 'atk_', upgrades: 2 },
        { key: 'crit_', upgrades: 3 },
        { key: 'hp_', upgrades: 1 },
        { key: 'crit_dmg_', upgrades: 2 },
      ],
    },
  ],
  wengines: [
    { ...engine, level: 60, modification: 5, phase: 3, location: 'Anby' },
  ],
}

it('upgrades an inline link without losing its mappings and stores a small cursor across swaps', () => {
  const { db, choices, second } = setup()
  db.storage.set('zzz_liveImport', {
    slot: 1,
    accountId: snapshot.account.id,
    runId: snapshot.runId,
    captureSession: 1,
    seq: 1,
    ids: choices,
  })
  const restored = new ZzzDatabase(1, db.storage)
  expect(restored.liveImport.apply(next)).toBe('applied')
  expect(restored.storage.get('zzz_liveImport')).not.toHaveProperty('ids')
  const other = new ZzzDatabase(2, new SandboxStorage())
  expect(restored.swapStorage(other)).toBe(true)
  expect(
    other.storage.keys.filter((k) => k.startsWith('zzz_liveImport'))
  ).toEqual([])
  const reloaded = new ZzzDatabase(1, restored.storage)
  expect(reloaded.liveImport.apply(next)).toBe('duplicate')
  expect(reloaded.discs.get(second.discId)?.level).toBe(15)
})

it('rejects malformed remote IDs in legacy links and split mapping records', () => {
  const { db, choices } = setup()
  approve(db, choices)
  const header = db.storage.get('zzz_liveImport')
  for (const ids of [
    { 'disc:01': 'zzz_disc_0' },
    { 'wengine:-2': 'zzz_wengine_1' },
    { 'disc:100': '' },
    { 'wengine:1': 42 },
    { 'unknown:1': 'zzz_disc_0' },
  ]) {
    db.storage.set('zzz_liveImport', { ...header, ids })
    expect(new ZzzDatabase(1, db.storage).liveImport.accountId).toBeUndefined()
    db.storage.set('zzz_liveImport', header)
    db.storage.set('zzz_liveImport_ids', ids)
    expect(new ZzzDatabase(1, db.storage).liveImport.accountId).toBeUndefined()
  }
})

it('commits a one-disc delta without reading or writing unrelated IDs and keeps the pre-sync backup', () => {
  const { db } = setup()
  approve(db, 'mirror')
  const before = db.liveImport.backupJSON()
  const unchanged = db.wengines.values
  const writes = vi.spyOn(db.storage, 'set')
  const reads = vi.spyOn(db.storage, 'getString')
  const change = validatedDelta.parse({
    ...delta,
    discs: { upsert: next.discs },
  })
  expect(db.liveImport.applyDelta(change)).toBe('applied')
  expect(db.wengines.values).toBe(unchanged)
  expect(JSON.stringify(writes.mock.calls)).not.toContain('disc:104')
  expect(reads).not.toHaveBeenCalledWith('zzz_liveImport_ids')
  expect(db.liveImport.backupJSON()).toBe(before)
  const restored = new ZzzDatabase(1, db.storage)
  expect(
    restored.liveImport.apply({
      ...snapshot,
      seq: 2,
      discs: [...next.discs, snapshot.discs[1]],
    })
  ).toBe('duplicate')
  expect(restored.chars.get('Anby')?.equippedDiscs[6]).toBeTruthy()
})

it('unequips unmatched local gear when an Agent first appears in a delta', () => {
  const { db, choices } = setup()
  const local = db.wengines.new({ ...engine, location: 'Anby', lock: true })
  const partial = { ...snapshot, agents: [] }
  approve(db, choices, partial)
  expect(db.wengines.get(local)?.location).toBe('Anby')
  const change = validatedDelta.parse({ ...delta, agents: { upsert: [anby] } })
  expect(db.liveImport.applyDelta(change)).toBe('applied')
  expect(db.wengines.get(local)).toMatchObject({ location: '', lock: true })
  expect(db.liveImport.apply({ ...snapshot, seq: 2 })).toBe('duplicate')
})

it('matches a full sync across additions, removals, saved builds and a failed cursor write', () => {
  stopClock()
  const { db, choices, list } = setup()
  approve(db, choices)
  const expected = new ZzzDatabase(1, new SandboxStorage())
  expected.storage.copyFrom(db.storage)
  const full = new ZzzDatabase(1, expected.storage)
  const discs = [...next.discs, { ...disc, id: 'disc:111' }]
  const change = validatedDelta.parse({
    ...delta,
    discs: { upsert: discs, remove: ['disc:104'] },
    wengines: { upsert: next.wengines, remove: ['wengine:57'] },
    agents: { upsert: next.agents },
  })
  expect(full.liveImport.apply({ ...next, discs })).toBe('applied')
  const before = db.exportZOOD()
  const write = db.storage.set.bind(db.storage)
  const writes = vi
    .spyOn(db.storage, 'set')
    .mockImplementation((key, value) => {
      if (key === 'zzz_liveImport') throw Error('full')
      write(key, value)
    })
  expect(db.liveImport.applyDelta(change)).toBe('failed')
  expect(db.exportZOOD()).toEqual(before)
  expect(new ZzzDatabase(1, db.storage).exportZOOD()).toEqual(before)
  writes.mockImplementation(write)
  expect(db.liveImport.applyDelta(change)).toBe('applied')
  expect(writes).not.toHaveBeenCalledWith(
    'zzz_liveImport_ids',
    expect.anything()
  )
  for (const current of [db, new ZzzDatabase(1, db.storage)]) {
    expect(current.discs.values).toEqual(full.discs.values)
    expect(current.wengines.values).toEqual(full.wengines.values)
    expect(current.chars.values).toEqual(full.chars.values)
    expect(current.generatedBuildList.get(list)).toEqual(
      full.generatedBuildList.get(list)
    )
    expect(current.liveImport.apply({ ...next, discs })).toBe('duplicate')
  }
})

it('follows approved IDs across reload, upgrades one copy, and leaves the other build missing', () => {
  const { db, first, second, choices, list } = setup()
  const plan = db.optConfigs.new({ generatedBuildListId: list })
  db.chars.set('Anby', { ...anby, potential: 3 })
  approve(db, choices)
  expect(db.liveImport.accountId).toBe(snapshot.account.id)
  const linked = new ZzzDatabase(1, db.storage)
  expect(linked.liveImport.apply(next)).toBe('applied')
  for (const current of [linked, new ZzzDatabase(1, db.storage)]) {
    expect(current.discs.get(first.discId)).toBeUndefined()
    expect(current.wengines.get(first.wengineId)).toBeUndefined()
    expect(current.discs.get(second.discId)).toMatchObject({
      lock: false,
      trash: true,
      level: 15,
    })
    expect(current.wengines.get(second.wengineId)).toMatchObject({
      lock: false,
      level: 60,
      phase: 3,
    })
    expect(current.chars.get('Anby')).toMatchObject({
      potential: 3,
      level: 60,
      promotion: 5,
      core: 6,
      special: 12,
      equippedDiscs: { 6: second.discId },
      equippedWengine: second.wengineId,
    })
    expect(current.optConfigs.get(plan)?.generatedBuildListId).toBe(list)
    const builds = current.generatedBuildList.get(list)!.builds
    expect(builds).toHaveLength(2)
    expect(builds[0].discIds[6]).toBeUndefined()
    expect(builds[0].wengineId).toBeUndefined()
    expect(builds[1].discIds[6]).toBe(second.discId)
    expect(builds[1].wengineId).toBe(second.wengineId)
  }
})

it('lets saved builds follow their pieces through a sync, and be edited while it locks the gear', () => {
  const { db, first, second, choices } = setup()
  const lists = db.generatedBuildList
  const gear = ({ discId, wengineId }: typeof first) => ({
    wengineId,
    discIds: slot6(discId),
  })
  const pieces = (current: ZzzDatabase) =>
    current.generatedBuildList
      .savedBuilds('Anby')
      .map(({ name, gear }) => [name, gear.discIds[6], gear.wengineId])
      .sort()
  lists.saveBuild({ agent: 'Anby', name: 'Kept', gear: gear(second) })
  lists.saveBuild({ agent: 'Anby', name: 'Scrapped', gear: gear(first) })
  approve(db, choices)
  expect(pieces(db)).toEqual([
    ['Kept', second.discId, second.wengineId],
    ['Scrapped', first.discId, first.wengineId],
  ])
  expect(db.liveImport.apply(next)).toBe('applied')
  const synced = [
    ['Kept', second.discId, second.wengineId],
    ['Scrapped', undefined, undefined],
  ]
  for (const current of [db, new ZzzDatabase(1, db.storage)])
    expect(pieces(current)).toEqual(synced)

  db.liveImportEnabled = () => true
  expect(db.canEditInventory()).toBe(false)
  const [scrapped] = lists
    .savedBuilds('Anby')
    .filter(({ name }) => name === 'Scrapped')
  lists.remove(scrapped.id)
  lists.saveBuild({ agent: 'Anby', name: 'Also', gear: gear(second) })
  const kept = lists.savedBuilds('Anby').find(({ name }) => name === 'Kept')!
  lists.renameBuild(kept.id, 'Renamed')
  for (const current of [db, new ZzzDatabase(1, db.storage)])
    expect(pieces(current)).toEqual([
      ['Also', second.discId, second.wengineId],
      ['Renamed', second.discId, second.wengineId],
    ])
})

it('requires a new review if a raw snapshot changes in place', () => {
  const { db, choices } = setup()
  const input = { ...snapshot, agents: [{ ...anby }] }
  const review = previewFor(db, choices, input)
  input.agents[0].dodge -= 1
  expect(db.liveImport.apply(input, review)).toBe('stale')
  expect(db.liveImport.accountId).toBeUndefined()
})

it('requires the same validated snapshot even when a new capture has identical contents', () => {
  const { db, choices } = setup()
  const input = validatedSnapshot.parse(snapshot)
  const review = previewFor(db, choices, input)
  expect(db.liveImport.apply(validatedSnapshot.parse(snapshot), review)).toBe(
    'stale'
  )
  expect(db.liveImport.accountId).toBeUndefined()
})

it('binds confirmation to the reviewed snapshot, local inventory, slot and active review', () => {
  const { db, choices, first } = setup()
  const review = () => previewFor(db, choices)
  expect(db.liveImport.apply(snapshot)).toBe('review-required')
  const cancelled = review()
  db.liveImport.cancel()
  expect(db.liveImport.apply(snapshot, cancelled)).toBe('review-required')
  expect(
    new ZzzDatabase(2, new SandboxStorage()).liveImport.apply(
      snapshot,
      review()
    )
  ).toBe('review-required')
  expect(db.liveImport.apply({ ...next, seq: 1 }, review())).toBe('stale')
  const pending = review()
  db.discs.set(first.discId, { lock: false })
  const before = db.exportZOOD()
  expect(db.liveImport.apply(snapshot, pending)).toBe('stale')
  expect(db.exportZOOD()).toEqual(before)
  expect(db.liveImport.accountId).toBeUndefined()
})

it('rejects stale, repeated, incomplete and wrong-account updates, then accepts a clean empty section', () => {
  const { db, choices } = setup()
  approve(db, choices)
  expect(db.liveImport.apply(next)).toBe('applied')
  const current = new ZzzDatabase(1, db.storage)
  const before = current.exportZOOD()
  const empty = { ...snapshot, captureSession: 2, discs: [], wengines: [] }
  expect(current.liveImport.apply(next)).toBe('duplicate')
  expect(current.liveImport.apply(snapshot)).toBe('stale')
  expect(
    current.liveImport.apply({
      ...empty,
      account: { ...snapshot.account, id: 'Asia:10000001', region: 'Asia' },
    })
  ).toBe('mismatch')
  expect(current.liveImport.apply({ ...empty, wengines: undefined })).toBe(
    'invalid'
  )
  expect(
    current.liveImport.apply({ ...empty, discs: [{ ...disc, substats: [] }] })
  ).toBe('invalid')
  expect(current.exportZOOD()).toEqual(before)
  const local = current.wengines.new({ ...engine, lock: true })
  expect(current.liveImport.apply(empty)).toBe('applied')
  expect(current.liveImport.apply({ ...next, seq: 10 })).toBe('stale')
  expect(current.discs.size).toBe(0)
  expect(current.wengines.keys).toEqual([local])
  expect(current.wengines.get(local)?.lock).toBe(true)
})

it('preserves local flags on old rows and applies flags received in a later delta', () => {
  const { db, choices, first, second } = setup()
  const initial = validatedSnapshot.parse({
    ...snapshot,
    discs: snapshot.discs.map((row) => ({ ...row, lock: false, trash: true })),
    wengines: snapshot.wengines.map((row) => ({ ...row, lock: false })),
  })
  approve(db, choices, initial)
  const inventory = trackInventory(initial)
  for (const { discId, wengineId } of [first, second]) {
    db.discs.set(discId, { lock: true, trash: false })
    db.wengines.set(wengineId, { lock: true })
  }

  // Only the second local copy gets a new row while the slot is inactive.
  const change = validatedDelta.parse({
    ...delta,
    discs: { upsert: [initial.discs[0]] },
    wengines: { upsert: [initial.wengines[0]] },
  })
  expect(inventory.advance(change)).toBe(true)
  const { snapshot: latest, receivedAt } = inventory.current()
  const current = new ZzzDatabase(1, db.storage)
  expect(current.liveImport.apply(latest, undefined, receivedAt)).toBe(
    'applied'
  )
  expect(current.discs.get(first.discId)).toMatchObject({
    lock: true,
    trash: false,
  })
  expect(current.wengines.get(first.wengineId)?.lock).toBe(true)
  expect(current.discs.get(second.discId)).toMatchObject({
    lock: false,
    trash: true,
  })
  expect(current.wengines.get(second.wengineId)?.lock).toBe(false)
})

it('restores manual equipment edits from the same sequence without replaying flags or republishing an unchanged duplicate', () => {
  const { db, choices, second } = setup()
  approve(db, choices)
  const known = {
    ...next,
    discs: [{ ...next.discs[0], lock: false }],
    wengines: [{ ...next.wengines[0], lock: false }],
  }
  expect(db.liveImport.apply(known)).toBe('applied')
  db.discs.set(second.discId, { lock: true, location: '' })
  db.wengines.set(second.wengineId, { lock: true, location: '' })
  const current = new ZzzDatabase(1, db.storage)
  expect(current.liveImport.apply(known)).toBe('applied')
  expect(current.discs.get(second.discId)).toMatchObject({
    lock: true,
    location: 'Anby',
  })
  expect(current.wengines.get(second.wengineId)).toMatchObject({
    lock: true,
    location: 'Anby',
  })
  const published = vi.fn()
  current.dbMeta.follow(published)
  const writes = vi.spyOn(current.storage, 'set')
  expect(current.liveImport.apply(known)).toBe('duplicate')
  expect(writes).not.toHaveBeenCalled()
  expect(published).not.toHaveBeenCalled()
})

it('rolls back a storage failure without publishing a partial upgrade, removal or cursor', () => {
  class LimitedStorage extends SandboxStorage {
    remaining = Number.POSITIVE_INFINITY
    override setString(key: string, value: string) {
      if (--this.remaining === 0) throw new Error('Storage full')
      super.setString(key, value)
    }
  }
  const storage = new LimitedStorage()
  const db = new ZzzDatabase(1, storage)
  approve(db)
  const before = db.exportZOOD()
  const observed: number[] = []
  db.discs.followAny(() => observed.push(db.wengines.size))
  const snapshots: number[] = []
  db.discs.followStore(() => snapshots.push(db.discs.values.length))
  storage.remaining = 2
  expect(db.liveImport.apply(next)).toBe('failed')
  expect(observed).toEqual([])
  expect(db.exportZOOD()).toEqual(before)
  const reloaded = new ZzzDatabase(1, storage)
  expect(reloaded.exportZOOD()).toEqual(before)
  expect(db.liveImport.apply(next)).toBe('applied')
  expect(observed).toEqual([1, 1])
  expect(snapshots).toEqual([db.discs.size])
})

it('does not overwrite a newer saved inventory from another database instance', () => {
  const { db, choices, second } = setup()
  approve(db, choices)
  const other = new ZzzDatabase(1, db.storage)
  other.discs.set(second.discId, { lock: true })
  expect(db.liveImport.apply(next)).toBe('stale')
  expect(new ZzzDatabase(1, db.storage).discs.get(second.discId)?.lock).toBe(
    true
  )
  expect(other.liveImport.apply(next)).toBe('applied')
  expect(db.liveImport.apply({ ...snapshot, seq: 3 })).toBe('stale')
})

it('swaps and unequips both gear types without moving unmatched local items to another Agent', () => {
  const { db, first, second, choices } = setup()
  const neko = {
    id: 'Nekomata',
    key: 'Nekomata',
    specialty: 'attack',
    level: 60,
    promotion: 5,
    mindscape: 3,
    core: 6,
    basic: 12,
    special: 11,
    dodge: 10,
    chain: 12,
    assist: 9,
  }
  const both = { ...snapshot, agents: [anby, neko] }
  const equip = (seq: number, locations: string[]) => ({
    ...both,
    seq,
    discs: snapshot.discs.map((d, i) => ({ ...d, location: locations[i] })),
    wengines: snapshot.wengines.map((w, i) => ({
      ...w,
      location: locations[i],
    })),
  })
  approve(db, choices)
  expect(db.liveImport.apply(equip(2, ['Anby', 'Nekomata']))).toBe('applied')
  expect(db.liveImport.apply(equip(3, ['Nekomata', 'Anby']))).toBe('applied')
  expect(db.chars.get('Anby')).toMatchObject({
    equippedDiscs: { 6: first.discId },
    equippedWengine: first.wengineId,
  })
  expect(db.chars.get('Nekomata')).toMatchObject({
    equippedDiscs: { 6: second.discId },
    equippedWengine: second.wengineId,
  })
  const local = db.discs.new({
    ...disc,
    substats: [...disc.substats],
    location: 'Nekomata',
    lock: true,
    trash: false,
  })
  expect(db.liveImport.apply(equip(4, ['', 'Nekomata']))).toBe('applied')
  expect(db.discs.get(local)).toMatchObject({ location: '', lock: true })
  expect(db.chars.get('Anby')).toMatchObject({
    equippedDiscs: { 6: '' },
    equippedWengine: '',
  })
  expect(db.chars.get('Nekomata')).toMatchObject({
    equippedDiscs: { 6: first.discId },
    equippedWengine: first.wengineId,
  })
  expect(db.liveImport.apply({ ...both, seq: 5 })).toBe('applied')
  expect(new ZzzDatabase(1, db.storage).chars.get('Nekomata')).toMatchObject({
    equippedDiscs: { 6: '' },
    equippedWengine: '',
  })
})

it('keeps links with their slots through swaps, omits them from files and unlinks without deleting plans', async () => {
  const { db, choices, list } = setup()
  approve(db, choices)
  expect(JSON.stringify(db.exportZOOD())).not.toContain(snapshot.account.id)
  const slot = new ZzzDatabase(2, new SandboxStorage())
  db.swapStorage(slot)
  expect(new ZzzDatabase(2, slot.storage).liveImport.accountId).toBeUndefined()
  const restored = new ZzzDatabase(1, db.storage)
  expect(restored.liveImport.accountId).toBe(snapshot.account.id)
  const before = restored.exportZOOD()
  restored.liveImport.unlink()
  expect(restored.exportZOOD()).toEqual(before)
  const unlinked = new ZzzDatabase(1, db.storage)
  expect(unlinked.liveImport.accountId).toBeUndefined()
  expect(unlinked.liveImport.apply(next)).toBe('review-required')
  expect(unlinked.generatedBuildList.get(list)).toBeDefined()
  approve(unlinked, choices)
  expect(await deleteData(unlinked)).toBeTruthy()
  expect(new ZzzDatabase(1, db.storage).liveImport.accountId).toBeUndefined()
})

it('persists only the removed mapping even on the first deletion after reload', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  const input = {
    ...snapshot,
    discs: Array.from({ length: 200 }, (_, i) => ({
      ...disc,
      id: `disc:${i + 1}`,
    })),
  }
  approve(db, 'auto', input)
  const reloaded = new ZzzDatabase(1, db.storage)
  const writes = vi.spyOn(db.storage, 'set')
  reloaded.discs.remove(reloaded.discs.keys[0])
  expect(JSON.stringify(writes.mock.calls)).not.toContain('disc:200')
  const restored = new ZzzDatabase(1, db.storage)
  expect(restored.liveImport.apply({ ...input, seq: 2 })).toBe('applied')
  expect(restored.discs.size).toBe(200)
})

it('keeps locally deleted mappings with their slot across swaps and a failed sync', () => {
  const { db, choices, second } = setup()
  approve(db, choices)
  db.discs.remove(second.discId)
  const replacement = db.discs.new({
    ...disc,
    substats: [...disc.substats],
    lock: true,
    trash: false,
  })
  expect(replacement).toBe(second.discId)
  const other = new ZzzDatabase(2, new SandboxStorage())
  expect(db.swapStorage(other)).toBe(true)
  expect(
    other.storage.keys.some((key) => key.startsWith('zzz_liveImport'))
  ).toBe(false)
  const restored = new ZzzDatabase(1, db.storage)
  const remove = db.storage.remove.bind(db.storage)
  vi.spyOn(db.storage, 'remove').mockImplementationOnce((key) => {
    if (key.startsWith('zzz_liveImport')) throw Error('failed')
    remove(key)
  })
  expect(restored.liveImport.apply({ ...snapshot, seq: 2 })).toBe('failed')
  const reloaded = new ZzzDatabase(1, db.storage)
  expect(reloaded.liveImport.apply(next)).toBe('applied')
  expect(reloaded.discs.get(replacement)).toMatchObject({
    lock: true,
    level: 0,
  })
})

it('retires all mappings for a cleared inventory in one link write', () => {
  const { db, choices } = setup()
  approve(db, choices)
  const writes = vi.spyOn(db.storage, 'set')
  db.discs.clear()
  expect(
    writes.mock.calls.filter(([key]) => key.startsWith('zzz_liveImport'))
  ).toHaveLength(1)
  const reloaded = new ZzzDatabase(1, db.storage)
  expect(reloaded.liveImport.apply(next)).toBe('applied')
  expect(reloaded.discs.size).toBe(1)
})

it('never gives a replacement an old mapping when the player deletes and recreates an identical copy', () => {
  const { db, choices, second } = setup()
  approve(db, choices)
  db.discs.remove(second.discId)
  db.wengines.remove(second.wengineId)
  const replacement = db.discs.new({
    ...disc,
    substats: [...disc.substats],
    lock: true,
    trash: false,
  })
  const other = db.wengines.new({ ...engine, lock: true })
  expect(replacement).toBe(second.discId)
  expect(other).toBe(second.wengineId)
  const current = new ZzzDatabase(1, db.storage)
  expect(current.liveImport.apply(next)).toBe('applied')
  expect(current.discs.get(replacement)).toMatchObject({
    lock: true,
    level: 0,
  })
  expect(current.wengines.get(other)).toMatchObject({ lock: true, level: 50 })
  expect(current.chars.get('Anby')!.equippedWengine).not.toBe(other)
  expect(current.chars.get('Anby')!.equippedDiscs[6]).not.toBe(replacement)
})

it('keeps the approved slot link through manual file preview and installation without trusting account data in a file', async () => {
  const { db, choices, second } = setup()
  approve(db, choices)
  const file = { ...db.exportZOOD(), liveImport: { accountId: 'untrusted' } }
  const { importedDatabase } = previewZOOD(db, file, true, false)
  await replaceWith(db, importedDatabase)
  const current = new ZzzDatabase(1, importedDatabase.storage)
  expect(current.liveImport.accountId).toBe(snapshot.account.id)
  expect(current.liveImport.apply(next)).toBe('applied')
  expect(current.discs.get(second.discId)?.level).toBe(15)
  expect(current.wengines.get(second.wengineId)?.level).toBe(60)
})

// The game's next full inventory, with both copies unchanged.
const resync = { ...snapshot, seq: 2 }
const discIdOf = (db: ZzzDatabase, list: string, build: number) =>
  db.generatedBuildList.get(list)!.builds[build].discIds['6']

it.each([
  ['this app', (id: string) => id],
  ['a scanner', () => undefined],
  ['another copy of this app', () => 'zzz_disc_40'],
])(
  'keeps the link of a disc that a file from %s changes',
  async (_name, fileId) => {
    const { db, choices, first, second, list } = setup()
    approve(db, choices)
    const file = JSON.parse(JSON.stringify(db.exportZOOD()))
    for (const row of file.discs)
      if (row.id === second.discId) {
        row.level = 3
        row.substats.push({ key: 'crit_dmg_', upgrades: 1 })
        row.id = fileId(row.id)
      }
    delete file.generatedBuildList
    const { importedDatabase } = previewZOOD(db, file, true, false)
    await replaceWith(db, importedDatabase)
    const current = new ZzzDatabase(1, importedDatabase.storage)
    expect(current.discs.get(second.discId)?.level).toBe(3)
    expect(current.liveImport.gameId(second.discId)).toBe('disc:103')
    expect(current.liveImport.apply(resync)).toBe('applied')
    expect([...current.discs.keys].sort()).toEqual(
      [first.discId, second.discId].sort()
    )
    expect(current.discs.get(second.discId)?.level).toBe(0)
    expect(discIdOf(current, list, 1)).toBe(second.discId)
  }
)

it('keeps the link of a disc whose ID another disc has in the file', () => {
  const { db, choices, second } = setup()
  approve(db, choices)
  const file = JSON.parse(JSON.stringify(db.exportZOOD()))
  file.discs = [
    { ...file.discs[0], id: second.discId, setKey: 'WoodpeckerElectro' },
  ]
  const { importedDatabase, importResult } = previewZOOD(db, file, true, false)
  const { discs, liveImport } = importedDatabase
  expect(discs.size).toBe(3)
  expect(discs.get(second.discId)?.setKey).toBe('SwingJazz')
  expect(liveImport.gameId(second.discId)).toBe('disc:103')
  const added = importResult.discIds.get(second.discId)!
  expect(discs.get(added)?.setKey).toBe('WoodpeckerElectro')
  expect(liveImport.gameId(added)).toBeUndefined()
})

it('forgets the link of a disc that an upload removes', () => {
  const { db, choices, first, second } = setup()
  approve(db, choices)
  const file = JSON.parse(JSON.stringify(db.exportZOOD()))
  file.discs = file.discs.filter(
    ({ id }: { id: string }) => id === first.discId
  )
  const { importedDatabase } = previewZOOD(db, file, false, false)
  expect(importedDatabase.discs.keys).toEqual([first.discId])
  expect(importedDatabase.liveImport.gameId(second.discId)).toBeUndefined()
  expect(importedDatabase.liveImport.gameId(first.discId)).toBe('disc:104')
})

it('exposes proposed Agent and gear changes and requires review for possible upgrades', () => {
  const { db, first } = setup()
  const review = db.liveImport.preview(next)
  expect(review).toMatchObject({
    ready: false,
    agents: [{ key: 'Anby', action: 'add' }],
  })
  const single = new ZzzDatabase(1, new SandboxStorage())
  single.chars.set('Anby', anby)
  single.discs.set(first.discId, db.discs.get(first.discId)!)
  single.wengines.set(first.wengineId, db.wengines.get(first.wengineId)!)
  expect(single.liveImport.preview(next)).toMatchObject({
    ready: false,
    agents: [{ key: 'Anby', action: 'update' }],
    discs: [{ id: disc.id, candidates: [first.discId] }],
    wengines: [{ id: engine.id, candidates: [first.wengineId] }],
  })
  const separate = previewFor(
    single,
    {
      [disc.id]: null,
      [engine.id]: null,
    },
    next
  )
  expect(separate.ready).toBe(true)
  expect(single.liveImport.apply(next, separate)).toBe('applied')
  expect(single.discs.get(first.discId)).toMatchObject({
    lock: true,
    level: 0,
  })
  expect(single.wengines.get(first.wengineId)).toMatchObject({
    lock: true,
    level: 50,
  })
  expect(single.discs.size).toBe(2)
  expect(single.wengines.size).toBe(2)
})

it('matches only complete copies and exposes competing remote copies even with a single local item', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  const longer = db.discs.new({
    ...disc,
    substats: [...disc.substats, { key: 'crit_dmg_', upgrades: 1 }],
    lock: true,
    trash: false,
  })
  const exact = db.discs.new({
    ...disc,
    substats: [...disc.substats].reverse(),
    lock: false,
    trash: false,
  })
  const single = { ...snapshot, discs: [disc] }
  expect(db.liveImport.preview(single)).toMatchObject({
    ready: true,
    discs: [
      { candidates: [exact], decision: { kind: 'match', localId: exact } },
    ],
  })
  expect(db.liveImport.preview(snapshot)).toMatchObject({
    ready: false,
    discs: [{ candidates: [exact] }, { candidates: [exact] }],
  })
  expect(db.liveImport.preview(single, { [disc.id]: longer })).toBe(
    'invalid-choice'
  )
  expect(db.liveImport.preview(single, { 'disc:999': exact })).toBe(
    'invalid-choice'
  )
  db.discs.set(exact, { trash: true })
  expect(db.liveImport.preview(single)).toMatchObject({ ready: false })
  db.discs.set(exact, { trash: false })
  db.generatedBuildList.new({
    buildDate: 12345,
    builds: [
      {
        value: 100,
        discIds: slot6(exact),
      },
    ],
  })
  expect(db.liveImport.preview(single)).toMatchObject({ ready: false })
})

it('applies explicit known flags and additions without republishing unchanged inventory', () => {
  const { db, first, second, choices } = setup()
  approve(db, choices)
  const stableDisc = db.discs.get(first.discId)
  const stableEngine = db.wengines.get(first.wengineId)
  const withFlags = {
    ...snapshot,
    seq: 2,
    discs: [
      { ...disc, lock: true, trash: false },
      snapshot.discs[1],
      { ...disc, id: 'disc:105' },
    ],
    wengines: [
      { ...engine, lock: true },
      snapshot.wengines[1],
      { ...engine, id: 'wengine:59' },
    ],
    agents: [{ ...anby, potential: 3 }],
  }
  expect(db.liveImport.apply(withFlags)).toBe('applied')
  expect(db.discs.get(second.discId)).toMatchObject({
    lock: true,
    trash: false,
  })
  expect(db.wengines.get(second.wengineId)?.lock).toBe(true)
  expect(db.chars.get('Anby')?.potential).toBe(3)
  expect(db.discs.values[2]).toMatchObject({ lock: false, trash: false })
  expect(db.wengines.values[2].lock).toBe(false)
  expect(db.discs.get(first.discId)).toBe(stableDisc)
  expect(db.wengines.get(first.wengineId)).toBe(stableEngine)
})

// The game can give the ID of dismantled gear to a new piece.
describe.each(['mirror', 'link', 'delta'] as const)(
  'when the game reuses IDs for different gear (%s)',
  (mode) => {
    const newDisc = {
      ...disc,
      id: 'disc:104',
      setKey: 'WoodpeckerElectro',
      slotKey: '4',
      mainStatKey: 'crit_',
      substats: [
        { key: 'atk_', upgrades: 1 },
        { key: 'def_', upgrades: 1 },
        { key: 'hp_', upgrades: 1 },
      ],
      location: 'Anby',
    } as const
    const newEngine = {
      ...engine,
      id: 'wengine:57',
      key: 'LunarPleniluna',
      location: 'Anby',
    } as const

    function reuse(wornBy: '' | 'Anby') {
      const { db, first, second, choices, list } = setup()
      const before = {
        ...snapshot,
        discs: [disc, { ...snapshot.discs[1], location: wornBy }],
        wengines: [engine, { ...snapshot.wengines[1], location: wornBy }],
      }
      approve(db, mode === 'mirror' ? 'mirror' : choices, before)
      const local = db.liveImport
      // Mirroring picks the pairs by itself.
      const gone = local.gameId(first.discId) === 'disc:104' ? first : second
      const kept = gone === first ? second : first
      expect(local.gameId(gone.wengineId)).toBe('wengine:57')
      const builds = gone === first ? [0, 1] : [1, 0]
      const after = {
        ...next,
        discs: [disc, newDisc],
        wengines: [engine, newEngine],
      }
      const result =
        mode === 'delta'
          ? local.applyDelta(
              validatedDelta.parse({
                ...delta,
                agents: { upsert: next.agents },
                discs: { upsert: [newDisc] },
                wengines: { upsert: [newEngine] },
              })
            )
          : local.apply(after)
      return { db, gone, kept, builds, list, after, result }
    }

    it.each(['', 'Anby'] as const)(
      'replaces the old pieces worn by "%s" and syncs the rest',
      (wornBy) => {
        const { db, gone, kept, builds, list, after, result } = reuse(wornBy)
        expect(result).toBe('applied')
        for (const current of [db, new ZzzDatabase(1, db.storage)]) {
          expect(current.chars.get('Anby')?.core).toBe(6)
          expect(current.discs.size).toBe(2)
          expect(current.wengines.size).toBe(2)
          expect(current.discs.get(gone.discId)).toBeUndefined()
          expect(current.wengines.get(gone.wengineId)).toBeUndefined()
          const added = current.discs.values.find(
            ({ setKey }) => setKey === 'WoodpeckerElectro'
          )!
          const addedEngine = current.wengines.values.find(
            ({ key }) => key === 'LunarPleniluna'
          )!
          // The flags of the old pieces don't carry over.
          expect(added).toMatchObject({
            slotKey: '4',
            lock: false,
            trash: false,
          })
          expect(addedEngine.lock).toBe(false)
          expect(current.chars.get('Anby')).toMatchObject({
            equippedDiscs: { 4: added.id, 6: '' },
            equippedWengine: addedEngine.id,
          })
          const { liveImport } = current
          expect(liveImport.gameId(added.id)).toBe('disc:104')
          expect(liveImport.gameId(addedEngine.id)).toBe('wengine:57')
          expect(liveImport.gameId(gone.discId)).toBeUndefined()
          expect(liveImport.gameId(gone.wengineId)).toBeUndefined()
          // A saved build loses the old piece, and never gets the new one.
          const saved = current.generatedBuildList.get(list)!.builds
          const [emptied, intact] = builds.map((i) => saved[i])
          expect(Object.values(emptied.discIds).filter(Boolean)).toEqual([])
          expect(emptied.wengineId).toBeUndefined()
          expect(intact.discIds[6]).toBe(kept.discId)
          expect(intact.wengineId).toBe(kept.wengineId)
          expect(liveImport.apply(after)).toBe('duplicate')
        }
      }
    )

    it('follows the new pieces from then on', () => {
      const { db, after } = reuse('')
      const [added] = db.discs.values.filter(({ slotKey }) => slotKey === '4')
      const current = new ZzzDatabase(1, db.storage)
      expect(
        current.liveImport.apply({
          ...after,
          runId: 'run-2',
          discs: [
            disc,
            {
              ...newDisc,
              level: 3,
              location: '',
              substats: [...newDisc.substats, { key: 'pen', upgrades: 1 }],
            },
          ],
        })
      ).toBe('applied')
      expect(current.discs.size).toBe(2)
      expect(current.discs.get(added.id)).toMatchObject({
        level: 3,
        location: '',
      })
    })
  }
)

it('keeps unlinked gear when the game reuses an ID and mirroring is off', () => {
  const { db, choices } = setup()
  const local = db.discs.new({
    ...disc,
    substats: [...disc.substats],
    lock: false,
    trash: false,
  })
  approve(db, choices)
  const reused = { ...disc, setKey: 'WoodpeckerElectro' }
  expect(db.liveImport.apply({ ...snapshot, seq: 2, discs: [reused] })).toBe(
    'applied'
  )
  expect(db.discs.get(local)?.setKey).toBe('SwingJazz')
  expect(db.discs.size).toBe(2)
})

it('refuses a reused ID in a repeat of the last inventory', () => {
  const { db, choices } = setup()
  approve(db, choices)
  const before = db.exportZOOD()
  const reused = { ...disc, setKey: 'WoodpeckerElectro' }
  expect(
    db.liveImport.apply({ ...snapshot, discs: [reused, snapshot.discs[1]] })
  ).toBe('stale')
  expect(db.exportZOOD()).toEqual(before)
})

it('does not remove a different W-Engine installed with the same local ID by a manual file', async () => {
  const { db, choices, first } = setup()
  approve(db, choices)
  const file = db.exportZOOD()
  file.wengines = db.wengines.values.map((w) => ({
    ...w,
    key: 'LunarPleniluna',
  }))
  const { importedDatabase } = previewZOOD(db, file, false, false)
  await replaceWith(db, importedDatabase)
  const current = new ZzzDatabase(1, importedDatabase.storage)
  expect(current.liveImport.apply({ ...next, wengines: [] })).toBe('applied')
  expect(current.wengines.get(first.wengineId)?.key).toBe('LunarPleniluna')
})

it('retires the old equipment identity when a later live addition reuses a removed local ID', () => {
  const { db, choices, second } = setup()
  approve(db, choices)
  const oldDisc = db.discs.identity(second.discId)
  const oldEngine = db.wengines.identity(second.wengineId)
  expect(
    db.liveImport.apply({
      ...snapshot,
      seq: 2,
      discs: [snapshot.discs[1]],
      wengines: [snapshot.wengines[1]],
    })
  ).toBe('applied')
  expect(
    db.liveImport.apply({
      ...snapshot,
      seq: 3,
      discs: [snapshot.discs[1], { ...disc, id: 'disc:105' }],
      wengines: [snapshot.wengines[1], { ...engine, id: 'wengine:59' }],
    })
  ).toBe('applied')
  expect(db.discs.get(second.discId)).toBeDefined()
  expect(db.wengines.get(second.wengineId)).toBeDefined()
  expect(db.discs.identity(second.discId)).not.toBe(oldDisc)
  expect(db.wengines.identity(second.wengineId)).not.toBe(oldEngine)
})

it('requires a decision for every singleton after unlink and reload, even without a flag or build', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  const single = { ...snapshot, discs: [disc], wengines: [engine] }
  approve(db, {}, single)
  const local = db.discs.keys[0]
  db.discs.set(local, { lock: true })
  const list = db.generatedBuildList.new({
    buildDate: 12345,
    builds: [
      {
        value: 100,
        discIds: slot6(local),
      },
    ],
  })
  db.liveImport.unlink()
  const other = {
    ...single,
    account: { ...snapshot.account, region: 'Asia', id: 'Asia:10000001' },
  }
  const current = new ZzzDatabase(1, db.storage)
  expect(current.liveImport.preview(other)).toMatchObject({
    ready: false,
    discs: [{ decision: { kind: 'unresolved' } }],
    wengines: [{ decision: { kind: 'unresolved' } }],
  })
  approve(
    current,
    {
      [disc.id]: null,
      [engine.id]: null,
    },
    other
  )
  const linked = new ZzzDatabase(1, db.storage)
  expect(
    linked.liveImport.apply({ ...other, seq: 2, discs: [], wengines: [] })
  ).toBe('applied')
  expect(linked.discs.get(local)?.lock).toBe(true)
  expect(linked.generatedBuildList.get(list)?.builds[0].discIds[6]).toBe(local)
  expect(linked.wengines.keys).toEqual(db.wengines.keys)
})

it('requires unlink before another account can review or map the same stable IDs', () => {
  const { db, choices, first, second } = setup()
  approve(db, choices)
  const other = {
    ...snapshot,
    account: { ...snapshot.account, region: 'Asia', id: 'Asia:10000001' },
  }
  expect(db.liveImport.preview(other)).toBe('already-linked')
  db.liveImport.unlink()
  approve(
    db,
    {
      'disc:103': null,
      'disc:104': null,
      'wengine:56': null,
      'wengine:57': null,
    },
    other
  )
  expect(
    db.liveImport.apply({ ...other, seq: 2, discs: [], wengines: [] })
  ).toBe('applied')
  expect(db.discs.keys).toEqual([first.discId, second.discId])
  expect(db.wengines.keys).toEqual([first.wengineId, second.wengineId])
})

it('does not repurpose missing linked positions after a partial slot restore', () => {
  const { db, choices, first } = setup()
  approve(db, choices)
  db.storage.remove(first.discId)
  const restored = new ZzzDatabase(1, db.storage)
  const before = restored.exportZOOD()
  expect(restored.liveImport.apply(next)).toBe('stale')
  expect(restored.exportZOOD()).toEqual(before)
})
