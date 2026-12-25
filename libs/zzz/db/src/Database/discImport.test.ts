import type { IDisc } from '@genshin-optimizer/zzz/zood'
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
