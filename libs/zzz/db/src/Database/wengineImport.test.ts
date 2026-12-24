import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import type { IWengine } from '@genshin-optimizer/zzz/zood'
import type { DiscIds } from '../Interfaces'
import { ZzzDatabase } from './Database'
import { currentDBVersion } from './migrate'

const engine: IWengine = {
  key: 'DeepSeaVisitor',
  level: 60,
  modification: 5,
  phase: 1,
  location: '',
  lock: false,
}
const other: IWengine = { ...engine, key: 'HellfireGears' }

function newDatabase(...wengines: Partial<IWengine>[]) {
  const db = new ZzzDatabase(1, createTestSandboxStorage())
  for (const wengine of wengines) db.wengines.new({ ...engine, ...wengine })
  return db
}

/** An upload as parsed from JSON, so it can hold values the types rule out. */
function upload(wengines: unknown, more: object = {}) {
  return JSON.parse(
    JSON.stringify({
      format: 'ZOD',
      dbVersion: currentDBVersion,
      version: 1,
      source: 'Zenless Optimizer',
      wengines,
      ...more,
    })
  )
}

type Options = { keep?: boolean; ignoreDups?: boolean }

/** Imports the file, and checks that the preview and a reload agree with it. */
function importFile(
  db: ZzzDatabase,
  file: Parameters<ZzzDatabase['importZOOD']>[0],
  { keep = false, ignoreDups = false }: Options = {}
) {
  const { importedDatabase, importResult } = db.previewZOOD(
    file,
    keep,
    ignoreDups
  )
  expect(db.importZOOD(file, keep, ignoreDups)).toEqual(importResult)
  const reloaded = new ZzzDatabase(1, db.storage)
  for (const { wengines, generatedBuildList } of [importedDatabase, reloaded]) {
    expect(wengines.values).toEqual(db.wengines.values)
    expect(generatedBuildList.values).toEqual(db.generatedBuildList.values)
  }
  const { wengines } = importResult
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
const results = (...wengineIds: string[]) => ({
  buildDate: 1,
  builds: wengineIds.map((wengineId) => ({
    value: 1,
    wengineId,
    discIds: {} as DiscIds,
  })),
})
const resultIds = (db: ZzzDatabase, list: string) =>
  db.generatedBuildList.get(list)?.builds.map(({ wengineId }) => wengineId)

describe('a different W-Engine under the ID of a stored one', () => {
  const held = { location: 'Anby', lock: true } as const

  it('leaves the stored one with its Agent and adds the other', () => {
    const db = newDatabase(held)
    const counts = importFile(db, upload([{ ...other, id: id(0) }]), {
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
    const unmatched = newDatabase(held)
    const file = [{ ...other, id: id(0) }]
    expect(importFile(unmatched, upload(file))).toMatchObject({
      new: 1,
      remove: 1,
      notInImport: 0,
    })
    expect(unmatched.wengines.values).toEqual([{ ...other, id: id(0) }])
    expect(unmatched.chars.get('Anby')?.equippedWengine).toBe('')

    const matched = newDatabase(held)
    file.push({ ...engine, ...held, id: id(1) })
    expect(importFile(matched, upload(file))).toMatchObject({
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
          const db = newDatabase({ ...old, location: 'Anby' })
          const uploaded = { ...engine, ...change, location: 'Anby' }
          const counts = importFile(db, upload([{ ...uploaded, ...file }]), {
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
    const db = newDatabase({ phase: 2, level: 50, modification: 5 })
    const stored = db.wengines.values[0]
    const file = upload([{ ...engine, ...change, id: id(0) }])
    importFile(db, file, { keep: true })
    expect(db.wengines.get(id(0))).toEqual(stored)
    expect(db.wengines.size).toBe(2)
  })

  it('removes the copy that was used up for a phase only with the delete option', () => {
    for (const row of [{ id: id(1) }, {}])
      for (const keep of [false, true]) {
        const db = newDatabase({}, {})
        const file = upload([{ ...engine, phase: 2, ...row }])
        const counts = importFile(db, file, { keep })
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
    const db = newDatabase({ level: 50, modification: 4 }, {}, { phase: 3 })
    const counts = importFile(
      db,
      upload([
        { ...engine, phase: 2 },
        engine,
        { ...engine, phase: 3, id: id(2) },
      ])
    )
    expect(db.wengines.values.map(({ phase }) => phase)).toEqual([2, 1, 3])
    expect(counts).toMatchObject({ new: 0, unchanged: 2, upgraded: 1 })
  })

  it('upgrades the closest stored copy, so that every copy in the file finds one', () => {
    const db = newDatabase({ level: 1, modification: 0 }, {})
    const counts = importFile(
      db,
      upload([
        { ...engine, phase: 2 },
        { ...engine, level: 10, modification: 1 },
      ])
    )
    expect(db.wengines.values.map(({ level }) => level)).toEqual([10, 60])
    expect(counts).toMatchObject({ new: 0, upgraded: 2, remove: 0 })
  })

  it('prefers the copy that the same Agent holds', () => {
    for (const change of [{}, { phase: 2 }] as const) {
      const db = newDatabase({}, { location: 'Nicole' }, { location: 'Anby' })
      importFile(
        db,
        upload([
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

  it('keeps the locks of identical copies when a file without IDs is uploaded again', () => {
    const rows = [engine, { ...engine, lock: true }]
    const db = newDatabase(...rows)
    const before = db.wengines.values
    importFile(db, upload(rows))
    expect(db.wengines.values).toEqual(before)
    importFile(db, upload([...rows].reverse()))
    expect(db.wengines.values).toEqual(before)
  })
})

describe('the Agents that hold W-Engines', () => {
  it('stay the same if no W-Engine in the file has an owner', () => {
    const db = newDatabase({}, { location: 'Anby' }, { location: 'Nicole' })
    const rows = [{ ...engine, phase: 2 }, { ...engine, phase: 2 }, other]
    importFile(db, upload(rows))
    expect(db.wengines.values).toEqual([
      { ...engine, phase: 2, location: 'Anby', id: id(1) },
      { ...engine, phase: 2, location: 'Nicole', id: id(2) },
      { ...other, id: id(3) },
    ])
    expect(db.chars.get('Anby')?.equippedWengine).toBe(id(1))
  })

  it.each(['Nicole', 'NewAgent'])(
    'follow the file if one has an owner, here %s',
    (location) => {
      const db = newDatabase({ location: 'Anby' }, { key: 'SteamOven' })
      const rows = [engine, { ...engine, key: 'SteamOven', location }]
      importFile(db, upload(rows))
      expect(db.wengines.get(id(0))?.location).toBe('')
      expect(db.chars.get('Anby')?.equippedWengine).toBe('')
      expect(db.wengines.get(id(1))?.location).toBe(
        location === 'Nicole' ? 'Nicole' : ''
      )
    }
  )

  it('do not pass on a replaced W-Engine that the file does not mention', () => {
    const db = newDatabase({ location: 'Anby' }, { ...other, location: 'Ben' })
    importFile(db, upload([{ ...other, location: 'Anby' }]), { keep: true })
    expect(db.wengines.values.map(({ location }) => location)).toEqual([
      '',
      'Anby',
    ])
    expect(db.chars.get('Ben')?.equippedWengine).toBe('')
  })
})

describe('import options', () => {
  it.each([false, true])(
    'keeps every W-Engine if the file has no valid one (keep: %s)',
    (keep) => {
      for (const ignoreDups of [false, true])
        for (const rows of [undefined, [], [{ ...engine, key: 'NewEngine' }]]) {
          const db = newDatabase({ location: 'Anby', lock: true }, other)
          const before = db.wengines.values
          const counts = importFile(db, upload(rows), { keep, ignoreDups })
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
      const db = newDatabase({}, other)
      const file = upload([
        { ...engine, id: id(0) },
        { ...engine, phase: 2 },
      ])
      const counts = importFile(db, file, { keep, ignoreDups: true })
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
    const db = newDatabase({ lock: true })
    const file = upload(
      [
        { ...other, ...first },
        { ...engine, ...second },
      ],
      { ...(source && { source }) }
    )
    importFile(db, file, { keep: true })
    expect(db.wengines.values).toEqual([
      { ...engine, id: id(0) },
      { ...other, id: id(1) },
    ])
  })

  it('keeps those of a complete backup in an empty slot', () => {
    const source = newDatabase(
      { location: 'Anby', lock: true },
      other,
      {},
      { phase: 3, location: 'Nicole' }
    )
    source.wengines.remove(id(1))
    source.generatedBuildList.set(
      'zzz_generatedBuildList_0',
      results(id(0), id(3))
    )
    const db = newDatabase()
    importFile(db, JSON.parse(JSON.stringify(source.exportZOOD())))
    expect(db.wengines.values).toEqual(source.wengines.values)
    expect(db.chars.values).toEqual(source.chars.values)
    expect(db.generatedBuildList.values).toEqual(
      source.generatedBuildList.values
    )
  })
})

describe('saved results after an upload', () => {
  const list = 'zzz_generatedBuildList_file'
  const file = (rows: object[], ids: string[], source?: string) =>
    upload(rows, {
      generatedBuildList: [{ ...results(...ids), id: list }],
      ...(source && { source }),
    })

  it.each([
    [true, false],
    [false, false],
    [true, true],
  ])(
    'mean the same W-Engines as before (keep: %s, ignoreDups: %s)',
    (keep, ignoreDups) => {
      // Each ID means a different W-Engine in the file.
      const db = newDatabase({}, other, { key: 'SteamOven' })
      const local = db.generatedBuildList.new(results(id(0), id(1), id(2)))
      const rows = [
        { ...other, phase: 2, id: id(0) },
        { ...engine, id: id(1) },
        { ...engine, key: 'TheVault', id: id(2) },
      ]
      importFile(db, file(rows, [id(0), id(1), id(2)]), { keep, ignoreDups })
      const names = (key: string) =>
        resultIds(db, key)?.map((id) => db.wengines.get(id)?.key)
      expect(names(list)).toEqual([
        'HellfireGears',
        'DeepSeaVisitor',
        'TheVault',
      ])
      expect(names(local)).toEqual([
        'DeepSeaVisitor',
        'HellfireGears',
        keep ? 'SteamOven' : undefined,
      ])
      expect(resultIds(db, local)?.[0]).toBe(id(0))
    }
  )

  it('follow the W-Engines of another tool, whose IDs are not used', () => {
    const db = newDatabase()
    const rows = [
      { ...other, id: 'b' },
      { ...engine, id: 'a' },
    ]
    importFile(db, file(rows, ['a', 'b'], 'Scanner'))
    expect(resultIds(db, list)).toEqual([id(1), id(0)])
    expect(db.wengines.get(id(1))?.key).toBe('DeepSeaVisitor')
  })
})
