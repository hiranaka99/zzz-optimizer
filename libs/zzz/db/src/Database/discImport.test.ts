import type { IDisc } from '@genshin-optimizer/zzz/schema'
import { ZzzDatabase } from './Database'
import {
  content,
  importFile,
  newDatabase,
  squadWithResults,
  upload,
} from './uploadTestUtils'

const disc: IDisc = {
  setKey: 'SwingJazz',
  rarity: 'S',
  level: 3,
  slotKey: '4',
  mainStatKey: 'hp_',
  substats: [
    { key: 'atk_', upgrades: 1 },
    { key: 'crit_', upgrades: 2 },
  ],
  location: '',
  lock: false,
  trash: false,
}
const locked = { ...disc, lock: true }
const trash = { ...disc, trash: true }

function withDiscs(...discs: IDisc[]) {
  const db = newDatabase()
  for (const disc of discs) db.discs.new(disc)
  return db
}

/** What is stored under each ID, whatever the order. */
const byId = (db: ReturnType<typeof newDatabase>) =>
  Object.fromEntries(content(db).discs.map((d: { id: string }) => [d.id, d]))

// Only rolls are stored, so correcting the value of a roll (#833) must not change
// a disc.
it('keeps the rolls of stored A-Rank and B-Rank discs through a reload and an upload', () => {
  const discs: IDisc[] = [
    {
      ...disc,
      rarity: 'A',
      level: 12,
      substats: [
        { key: 'hp', upgrades: 4 },
        { key: 'atk', upgrades: 1 },
        { key: 'pen', upgrades: 1 },
        { key: 'def', upgrades: 1 },
      ],
    },
    {
      ...disc,
      rarity: 'B',
      level: 9,
      slotKey: '1',
      mainStatKey: 'hp',
      substats: [
        { key: 'atk', upgrades: 2 },
        { key: 'def', upgrades: 1 },
        { key: 'pen', upgrades: 1 },
        { key: 'crit_', upgrades: 1 },
      ],
    },
  ]
  const db = withDiscs(...discs)
  const stored = byId(db)
  expect(Object.values(stored)).toEqual(
    discs.map((disc) => expect.objectContaining(disc))
  )
  const saved = JSON.stringify(db.storage.entries)
  expect(byId(new ZzzDatabase(1, db.storage))).toEqual(stored)
  expect(JSON.stringify(db.storage.entries)).toBe(saved)

  const { discs: counts } = importFile(db, upload({ discs }, 'Scanner'))
  expect(counts.unchanged).toHaveLength(2)
  expect(byId(db)).toEqual(stored)
})

describe('identical discs in a file from another tool', () => {
  it.each<[string, IDisc[]]>([
    ['locked first', [locked, disc]],
    ['locked last', [disc, locked]],
    ['three copies', [disc, locked, disc]],
    ['marked as trash', [disc, trash, locked]],
    [
      'held by Agents',
      [
        { ...disc, location: 'Anby' },
        { ...locked, location: 'Billy' },
      ],
    ],
    [
      'held by an Agent and free',
      [{ ...disc, location: 'Anby' }, locked, disc],
    ],
  ])('keep their flags on each upload: %s', (_, stored) => {
    // The file can list them in another order, and need not say who wears them.
    const free = stored.map((disc) => ({ ...disc, location: '' }))
    for (const rows of [stored, free])
      for (const discs of [rows, [...rows].reverse()])
        for (const keep of [true, false]) {
          const db = withDiscs(...stored)
          const file = upload({ discs }, 'Scanner')
          importFile(db, file, { keep })
          const once = byId(db)
          for (let i = 0; i < 2; i++) {
            const { discs: counts } = importFile(db, file, { keep })
            expect(counts.unchanged).toHaveLength(stored.length)
            expect(byId(db)).toEqual(once)
          }
        }
  })

  it('go to the stored copy with the same lock', () => {
    for (const rows of [
      [disc, locked],
      [locked, disc],
    ]) {
      const db = withDiscs(disc, locked)
      const before = byId(db)
      importFile(db, upload({ discs: rows }, 'Scanner'))
      expect(byId(db)).toEqual(before)
    }
  })

  it('leave the lock of a worn copy alone when a file without owners adds more', () => {
    const db = withDiscs({ ...locked, location: 'Anby' }, disc)
    const file = upload({ discs: [locked, locked, disc] }, 'Scanner')
    importFile(db, file)
    const once = byId(db)
    importFile(db, file)
    expect(byId(db)).toEqual(once)
  })

  it('upgrade the copy with the same lock', () => {
    const db = withDiscs(locked, disc, locked)
    const upgraded = {
      ...disc,
      level: 6,
      substats: [...disc.substats, { key: 'def_', upgrades: 1 }],
    }
    importFile(db, upload({ discs: [upgraded] }, 'Scanner'), { keep: true })
    expect(db.discs.get('zzz_disc_1')?.level).toBe(6)
  })
})

describe('a file without owners', () => {
  const worn = { ...disc, location: 'Anby' } as const
  const levelled: IDisc = {
    ...disc,
    level: 6,
    substats: [...disc.substats, { key: 'def_', upgrades: 1 }],
  }

  it.each<[string, IDisc[], object, IDisc]>([
    ['an identical spare', [disc, worn], disc, worn],
    ['an older identical spare', [worn, disc], disc, worn],
    [
      'an identical spare with the lock of the file',
      [locked, worn],
      locked,
      { ...worn, lock: true },
    ],
    [
      'a spare that the disc may be an upgrade of',
      [disc, worn],
      levelled,
      { ...levelled, location: 'Anby' },
    ],
  ])('keeps the disc of an Agent rather than %s', (_, stored, row, kept) => {
    const db = withDiscs(...stored)
    const { discs } = importFile(db, upload({ discs: [row] }, 'Scanner'))
    expect(db.discs.values).toMatchObject([kept])
    expect(db.discs.size).toBe(1)
    expect(db.chars.get('Anby')?.equippedDiscs[4]).toBe(db.discs.keys[0])
    expect(discs.unchanged.length + discs.upgraded.length).toBe(1)
    expect(discs.remove).toMatchObject([{ location: '' }])
  })

  it.each<[string, Partial<IDisc>]>([
    ['locked', { lock: true }],
    ['marked as trash', { trash: true }],
  ])('means the %s spare if nothing is deleted', (_, flags) => {
    for (const row of [
      { ...disc, ...flags },
      { ...levelled, ...flags },
    ]) {
      const db = withDiscs({ ...disc, ...flags }, worn)
      const before = db.discs.get('zzz_disc_1')
      importFile(db, upload({ discs: [row] }, 'Scanner'), { keep: true })
      expect(db.discs.values).toHaveLength(2)
      expect(db.discs.get('zzz_disc_0')).toMatchObject(row)
      expect(db.discs.get('zzz_disc_1')).toEqual(before)
    }
  })

  it('leaves the locks alone if it lists every copy', () => {
    const db = withDiscs(worn, locked, disc)
    const before = byId(db)
    for (const rows of [
      [locked, disc, disc],
      [disc, locked, disc],
      [disc, disc, locked],
    ]) {
      importFile(db, upload({ discs: rows }, 'Scanner'))
      expect(byId(db)).toEqual(before)
    }
  })
})

describe('a row without a lock value', () => {
  const { lock: _, ...unknownLock } = disc
  const file = (...discs: object[]) => upload({ discs }, 'Scanner')

  it.each([undefined, null, 'yes'])(
    'keeps the lock of the disc that it matches, here %s',
    (lock) => {
      for (const keep of [true, false])
        for (const stored of [locked, disc]) {
          const db = withDiscs({ ...stored, location: 'Anby' })
          const before = byId(db)
          for (const location of ['', 'Anby']) {
            const row = { ...unknownLock, location, lock }
            const { discs } = importFile(db, file(row), { keep })
            expect(discs.unchanged).toHaveLength(1)
            expect(byId(db)).toEqual(before)
          }
        }
    }
  )

  it('keeps the lock of the disc that it upgrades', () => {
    const db = withDiscs(locked)
    const substats = [...disc.substats, { key: 'def_', upgrades: 1 }]
    importFile(db, file({ ...unknownLock, level: 6, substats }))
    expect(db.discs.values).toMatchObject([{ level: 6, lock: true }])
  })

  it('leaves the copy with the right lock to a row that has one', () => {
    for (const stored of [
      [locked, disc],
      [disc, locked],
    ]) {
      const db = withDiscs(...stored)
      const before = byId(db)
      importFile(db, file(unknownLock, locked))
      importFile(db, file(unknownLock, disc))
      expect(byId(db)).toEqual(before)
    }
  })

  it('adds a new disc as unlocked, and a lock in the file still counts', () => {
    const db = withDiscs()
    importFile(db, file(unknownLock))
    expect(db.discs.values).toMatchObject([{ lock: false }])
    importFile(db, file(locked))
    expect(db.discs.values).toMatchObject([{ lock: true }])
    importFile(db, file(disc))
    expect(db.discs.values).toMatchObject([{ lock: false }])
  })
})

describe('a row without a trash value', () => {
  const { trash: _, ...unknownTrash } = disc
  const file = (...discs: object[]) => upload({ discs }, 'Scanner')

  it.each([undefined, null, 'yes'])(
    'keeps the trash mark of the disc that it matches, here %s',
    (trashValue) => {
      for (const keep of [true, false])
        for (const stored of [trash, disc]) {
          const db = withDiscs({ ...stored, location: 'Anby' })
          const before = byId(db)
          for (const location of ['', 'Anby']) {
            const row = { ...unknownTrash, location, trash: trashValue }
            const { discs } = importFile(db, file(row), { keep })
            expect(discs.unchanged).toHaveLength(1)
            expect(byId(db)).toEqual(before)
          }
        }
    }
  )

  it('keeps the trash mark of the disc that it upgrades', () => {
    const db = withDiscs(trash)
    const substats = [...disc.substats, { key: 'def_', upgrades: 1 }]
    importFile(db, file({ ...unknownTrash, level: 6, substats }))
    expect(db.discs.values).toMatchObject([{ level: 6, trash: true }])
  })

  it('leaves the copy with the right trash mark to a row that has one', () => {
    for (const stored of [
      [trash, disc],
      [disc, trash],
    ]) {
      const db = withDiscs(...stored)
      const before = byId(db)
      importFile(db, file(unknownTrash, trash))
      importFile(db, file(unknownTrash, disc))
      expect(byId(db)).toEqual(before)
    }
  })

  it('adds a new disc as not trash, and a trash value in the file still counts', () => {
    const db = withDiscs()
    importFile(db, file(unknownTrash))
    expect(db.discs.values).toMatchObject([{ trash: false }])
    importFile(db, file(trash))
    expect(db.discs.values).toMatchObject([{ trash: true }])
    importFile(db, file(disc))
    expect(db.discs.values).toMatchObject([{ trash: false }])
  })
})

describe('a disc with fewer substats in the file', () => {
  const partial: IDisc = { ...disc, substats: disc.substats.slice(0, 1) }
  const file = (...discs: object[]) => upload({ discs }, 'Scanner')

  it('keeps the stored substats when matching a same-level disc', () => {
    for (const keep of [true, false]) {
      const db = withDiscs({ ...disc, location: 'Anby' })
      const before = byId(db)
      const { discs } = importFile(db, file(partial), { keep })
      expect(discs.unchanged).toHaveLength(1)
      expect(byId(db)).toEqual(before)
    }
  })

  it('keeps the stored substats even when flags or location change', () => {
    const db = withDiscs(disc)
    const { discs } = importFile(db, file({ ...partial, lock: true }), {
      keep: true,
    })
    expect(discs.unchanged).toHaveLength(1)
    expect(db.discs.values).toMatchObject([
      { substats: disc.substats, lock: true },
    ])
  })

  it('keeps trailing stored substats when matching an upgrade with fewer substats', () => {
    const stored: IDisc = {
      ...disc,
      level: 0,
      substats: [
        { key: 'atk_', upgrades: 1 },
        { key: 'crit_', upgrades: 1 },
        { key: 'def_', upgrades: 1 },
      ],
    }
    const db = withDiscs(stored)
    const upgradedPartial: IDisc = {
      ...disc,
      level: 3,
      substats: [{ key: 'atk_', upgrades: 2 }],
    }
    const { discs } = importFile(db, file(upgradedPartial), { keep: true })
    expect(discs.upgraded).toHaveLength(1)
    expect(db.discs.values).toMatchObject([
      {
        level: 3,
        substats: [
          { key: 'atk_', upgrades: 2 },
          { key: 'crit_', upgrades: 1 },
          { key: 'def_', upgrades: 1 },
        ],
      },
    ])
  })
})

it.each([['1'], ['disc_1'], [7]])(
  'stores a disc whose ID a reload cannot find under another one, here %s',
  (id) => {
    const db = withDiscs(locked)
    const results = {
      id: 'zzz_generatedBuildList_0',
      buildDate: 1,
      builds: [{ value: 1, discIds: { 4: String(id) } }],
    }
    importFile(
      db,
      upload({
        discs: [{ ...disc, setKey: 'FangedMetal', id }],
        ...squadWithResults(results),
      }),
      { keep: true }
    )
    expect(db.discs.keys).toEqual(['zzz_disc_0', 'zzz_disc_1'])
    expect(db.generatedBuildList.values[0].builds[0].discIds[4]).toBe(
      'zzz_disc_1'
    )
  }
)
