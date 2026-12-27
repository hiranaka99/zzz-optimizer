import type { IWengine } from '@genshin-optimizer/zzz/schema'
import type { ZzzDatabase } from './Database'
import {
  importFile,
  newDatabase,
  squadWithResults,
  type UploadOptions,
  upload,
} from './uploadTestUtils'

const engine: IWengine = {
  key: 'DeepSeaVisitor',
  level: 60,
  modification: 5,
  phase: 1,
  location: '',
  lock: false,
}
const other: IWengine = { ...engine, key: 'HellfireGears' }

function withEngines(...wengines: Partial<IWengine>[]) {
  const db = newDatabase()
  for (const wengine of wengines) db.wengines.new({ ...engine, ...wengine })
  return db
}

const fileOf = (wengines: unknown, more: object = {}) =>
  upload({ wengines, ...more })

/** Imports the file and returns the counts of the preview. */
function importEngines(
  db: ZzzDatabase,
  file: Parameters<typeof importFile>[1],
  options?: UploadOptions
) {
  const { wengines } = importFile(db, file, options)
  return {
    import: wengines.import,
    beforeMerge: wengines.beforeMerge,
    new: wengines.new.length,
    unchanged: wengines.unchanged.length,
    upgraded: wengines.upgraded.length,
    remove: wengines.remove.length,
    notInImport: wengines.notInImport,
  }
}

const id = (index: number) => `zzz_wengine_${index}`

describe('a different W-Engine under the ID of a stored one', () => {
  const held = { location: 'Anby', lock: true } as const

  it('leaves the stored one with its Agent and adds the other', () => {
    const db = withEngines(held)
    const counts = importEngines(db, fileOf([{ ...other, id: id(0) }]), {
      keep: true,
    })
    expect(db.wengines.values).toEqual([
      { ...engine, ...held, id: id(0) },
      { ...other, id: id(1) },
    ])
    expect(db.chars.get('Anby')?.equippedWengine).toBe(id(0))
    expect(counts).toEqual({
      import: 1,
      beforeMerge: 1,
      new: 1,
      unchanged: 0,
      upgraded: 0,
      remove: 0,
      notInImport: 1,
    })
  })

  it('removes the stored one with the delete option only if nothing matches it', () => {
    const unmatched = withEngines(held)
    const file = [{ ...other, id: id(0) }]
    expect(importEngines(unmatched, fileOf(file))).toMatchObject({
      new: 1,
      remove: 1,
      notInImport: 0,
    })
    expect(unmatched.wengines.values).toEqual([{ ...other, id: id(0) }])
    expect(unmatched.chars.get('Anby')?.equippedWengine).toBe('')

    const matched = withEngines(held)
    file.push({ ...engine, ...held, id: id(1) })
    expect(importEngines(matched, fileOf(file))).toMatchObject({
      new: 1,
      unchanged: 1,
      remove: 0,
    })
    expect(matched.wengines.get(id(0))).toEqual({
      ...engine,
      ...held,
      id: id(0),
    })
  })
})

describe('matching W-Engines', () => {
  it.each([
    ['level', { level: 50, modification: 4 }, {}],
    ['modification', { level: 50, modification: 4 }, { level: 50 }],
    ['phase', {}, { phase: 2 }],
  ] as const)(
    'updates the stored copy with a higher %s, with and without its ID',
    (_, old, change) => {
      for (const file of [{ id: id(0) }, {}, { id: 'other' }])
        for (const keep of [false, true]) {
          const db = withEngines({ ...old, location: 'Anby' })
          const uploaded = { ...engine, ...change, location: 'Anby' }
          const counts = importEngines(db, fileOf([{ ...uploaded, ...file }]), {
            keep,
          })
          expect(db.wengines.values).toEqual([{ ...uploaded, id: id(0) }])
          expect(counts).toMatchObject({ new: 0, unchanged: 0, upgraded: 1 })
        }
    }
  )

  it.each([
    { phase: 1, level: 60 },
    { phase: 2, level: 40 },
    { phase: 2, level: 50, modification: 4 },
  ] as const)('does not take %o for a stored copy that has more', (change) => {
    const db = withEngines({ phase: 2, level: 50, modification: 5 })
    const stored = db.wengines.values[0]
    const file = fileOf([{ ...engine, ...change, id: id(0) }])
    importEngines(db, file, { keep: true })
    expect(db.wengines.get(id(0))).toEqual(stored)
    expect(db.wengines.size).toBe(2)
  })

  it('removes the copy that was used up for a phase only with the delete option', () => {
    for (const row of [{ id: id(1) }, {}])
      for (const keep of [false, true]) {
        const db = withEngines({}, {})
        const file = fileOf([{ ...engine, phase: 2, ...row }])
        const counts = importEngines(db, file, { keep })
        expect(db.wengines.values.map(({ phase }) => phase).sort()).toEqual(
          keep ? [1, 2] : [2]
        )
        expect(counts).toMatchObject({
          new: 0,
          upgraded: 1,
          remove: keep ? 0 : 1,
          notInImport: keep ? 1 : 0,
        })
      }
  })

  it('matches by ID, then identical copies, then upgrades, whatever the order of the file', () => {
    const db = withEngines({ level: 50, modification: 4 }, {}, { phase: 3 })
    const counts = importEngines(
      db,
      fileOf([
        { ...engine, phase: 2 },
        engine,
        { ...engine, phase: 3, id: id(2) },
      ])
    )
    expect(db.wengines.values.map(({ phase }) => phase)).toEqual([2, 1, 3])
    expect(counts).toMatchObject({ new: 0, unchanged: 2, upgraded: 1 })
  })

  it('upgrades the closest stored copy, so that every copy in the file finds one', () => {
    const db = withEngines({ level: 1, modification: 0 }, {})
    const counts = importEngines(
      db,
      fileOf([
        { ...engine, phase: 2 },
        { ...engine, level: 10, modification: 1 },
      ])
    )
    expect(db.wengines.values.map(({ level }) => level)).toEqual([10, 60])
    expect(counts).toMatchObject({ new: 0, upgraded: 2, remove: 0 })
  })

  it('prefers the copy that the same Agent holds', () => {
    for (const change of [{}, { phase: 2 }] as const) {
      const db = withEngines({}, { location: 'Nicole' }, { location: 'Anby' })
      importEngines(
        db,
        fileOf([
          { ...engine, ...change },
          { ...engine, ...change, location: 'Anby' },
        ])
      )
      expect(db.wengines.values).toEqual([
        { ...engine, ...change, id: id(0) },
        { ...engine, ...change, location: 'Anby', id: id(2) },
      ])
    }
  })
})

describe('the Agents that hold W-Engines', () => {
  it('stay the same if no W-Engine in the file has an owner', () => {
    const db = withEngines({}, { location: 'Anby' }, { location: 'Nicole' })
    const rows = [{ ...engine, phase: 2 }, { ...engine, phase: 2 }, other]
    importEngines(db, fileOf(rows))
    expect(db.wengines.values).toEqual([
      { ...engine, phase: 2, location: 'Anby', id: id(1) },
      { ...engine, phase: 2, location: 'Nicole', id: id(2) },
      { ...other, id: id(3) },
    ])
    expect(db.chars.get('Anby')?.equippedWengine).toBe(id(1))
  })

  it('keep the lock of theirs if a file without owners has the one of a spare', () => {
    for (const phase of [1, 2]) {
      const db = withEngines({ location: 'Anby' }, { lock: true })
      const file = fileOf([{ ...engine, phase, lock: true }])
      importEngines(db, file, { keep: true })
      expect(db.wengines.values).toEqual([
        { ...engine, location: 'Anby', id: id(0) },
        { ...engine, phase, lock: true, id: id(1) },
      ])
    }
  })

  it.each(['Nicole', 'NewAgent'])(
    'follow the file if one has an owner, here %s',
    (location) => {
      const db = withEngines({ location: 'Anby' }, { key: 'SteamOven' })
      const rows = [engine, { ...engine, key: 'SteamOven', location }]
      importEngines(db, fileOf(rows))
      expect(db.wengines.get(id(0))?.location).toBe('')
      expect(db.chars.get('Anby')?.equippedWengine).toBe('')
      expect(db.wengines.get(id(1))?.location).toBe(
        location === 'Nicole' ? 'Nicole' : ''
      )
    }
  )

  it('do not pass on a replaced W-Engine that the file does not mention', () => {
    const db = withEngines({ location: 'Anby' }, { ...other, location: 'Ben' })
    importEngines(db, fileOf([{ ...other, location: 'Anby' }]), { keep: true })
    expect(db.wengines.values.map(({ location }) => location)).toEqual([
      '',
      'Anby',
    ])
    expect(db.chars.get('Ben')?.equippedWengine).toBe('')
  })
})

describe('a W-Engine without a lock value in the file', () => {
  const { lock: _, ...unknownLock } = engine

  it.each([undefined, null])('keeps the stored lock, here %s', (lock) => {
    for (const keep of [true, false])
      for (const phase of [1, 2]) {
        const db = withEngines({ lock: true, location: 'Anby' })
        const row = { ...unknownLock, phase, lock }
        importEngines(db, fileOf([row]), { keep })
        expect(db.wengines.values).toEqual([
          { ...engine, phase, lock: true, location: 'Anby', id: id(0) },
        ])
      }
  })

  it('leaves the copy with the right lock to a row that has one', () => {
    for (const rows of [
      [engine, { ...engine, lock: true }],
      [{ ...engine, lock: true }, engine],
    ]) {
      const db = withEngines(...rows)
      const before = db.wengines.values
      importEngines(db, fileOf([unknownLock, engine]))
      importEngines(db, fileOf([unknownLock, { ...engine, lock: true }]))
      expect(db.wengines.values).toEqual(before)
    }
  })

  it('is added unlocked', () => {
    const db = withEngines()
    importEngines(db, fileOf([unknownLock]))
    expect(db.wengines.values).toEqual([{ ...engine, id: id(0) }])
  })
})

describe('import options', () => {
  it.each([false, true])(
    'keeps every W-Engine if the file has no valid one (keep: %s)',
    (keep) => {
      for (const ignoreDups of [false, true])
        for (const rows of [undefined, [], [{ ...engine, key: 'NewEngine' }]]) {
          const db = withEngines({ location: 'Anby', lock: true }, other)
          const before = db.wengines.values
          const counts = importEngines(db, fileOf(rows), { keep, ignoreDups })
          expect(db.wengines.values).toEqual(before)
          expect(counts).toEqual({
            import: rows?.length ?? 0,
            beforeMerge: 2,
            new: 0,
            unchanged: 0,
            upgraded: 0,
            remove: 0,
            notInImport: 2,
          })
        }
    }
  )

  it.each([false, true])(
    'adds every W-Engine as a new copy without duplicate detection (keep: %s)',
    (keep) => {
      const db = withEngines({}, other)
      const file = fileOf([
        { ...engine, id: id(0) },
        { ...engine, phase: 2 },
      ])
      const counts = importEngines(db, file, { keep, ignoreDups: true })
      expect(db.wengines.values).toEqual([
        { ...engine, id: id(0) },
        { ...other, id: id(1) },
        { ...engine, id: id(2) },
        { ...engine, phase: 2, id: id(3) },
      ])
      expect(counts).toMatchObject({
        new: 2,
        unchanged: 0,
        remove: 0,
        notInImport: 2,
      })
    }
  )
})

describe('IDs in the file', () => {
  it.each([
    ['without IDs', undefined, {}, {}],
    ['with the IDs of another tool', 'Scanner', { id: id(0) }, { id: id(1) }],
    ['with IDs that storage cannot read', undefined, { id: '1' }, { id: 2 }],
    ['with the same ID twice', undefined, { id: id(0) }, { id: id(0) }],
  ])('stores W-Engines %s', (_, source, first, second) => {
    // The stored W-Engine would match by ID if the ID counted.
    const db = withEngines({ lock: true })
    const file = fileOf(
      [
        { ...other, ...first },
        { ...engine, ...second },
      ],
      { ...(source && { source }) }
    )
    importEngines(db, file, { keep: true })
    expect(db.wengines.values).toEqual([
      { ...engine, id: id(0) },
      { ...other, id: id(1) },
    ])
  })

  it('matches identical Scanner rows to the newest copies in their stored order', () => {
    const db = withEngines({}, {}, {})
    const rows = ['a', 'b'].map((id) => ({ ...engine, id }))
    const { wengineIds } = importFile(db, fileOf(rows, { source: 'Scanner' }), {
      keep: true,
    })
    expect(wengineIds.get('a')).toBe(id(1))
    expect(wengineIds.get('b')).toBe(id(2))
  })

  it('keeps Scanner IDs in stored order when identical copies differ only by an omitted lock', () => {
    const db = withEngines({ lock: true }, {})
    const rows = ['a', 'b'].map((id) => ({ ...engine, id, lock: undefined }))
    const { wengineIds } = importFile(db, fileOf(rows, { source: 'Scanner' }))
    expect(wengineIds.get('a')).toBe(id(0))
    expect(wengineIds.get('b')).toBe(id(1))
  })

  it('remaps saved results even when Scanner IDs are not storage keys', () => {
    const db = withEngines()
    const list = 'zzz_generatedBuildList_file'
    const rows = [
      { ...other, id: 'b' },
      { ...engine, id: 'a' },
    ]
    const builds = ['a', 'b'].map((wengineId) => ({
      value: 1,
      discIds: {},
      wengineId,
    }))
    importEngines(
      db,
      fileOf(rows, {
        source: 'Scanner',
        ...squadWithResults({ id: list, buildDate: 1, builds }),
      })
    )
    const results = db.generatedBuildList.get(list)?.builds
    expect(results?.map((build) => build.wengineId)).toEqual([id(1), id(0)])
    expect(db.wengines.get(id(1))?.key).toBe('DeepSeaVisitor')
  })
})
