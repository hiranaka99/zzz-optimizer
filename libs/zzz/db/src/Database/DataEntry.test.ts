import { DBLocalStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from './Database'

const dbStorage = new DBLocalStorage(localStorage, 'zzz')
const dbIndex = 1
let database = new ZzzDatabase(dbIndex, dbStorage)

describe('Database', () => {
  beforeEach(() => {
    dbStorage.clear()
    database = new ZzzDatabase(dbIndex, dbStorage)
  })
  test('initialValue', () => {
    expect(database.dbMeta.get().lastEdit).toEqual(0)
  })
  test('keeps only valid metadata and defaults malformed fields independently', () => {
    const meta = database.dbMeta
    for (const invalid of [null, [], 'invalid', false, 42])
      expect(meta.validate(invalid)).toBeUndefined()
    expect(meta.validate({})).toStrictEqual({ name: 'Database 1', lastEdit: 0 })
    expect(
      meta.validate({ name: '', lastEdit: -1.5, optCharKey: 'Anby', extra: 1 })
    ).toStrictEqual({ name: '', lastEdit: -1.5, optCharKey: 'Anby' })
    for (const lastEdit of [
      '5',
      null,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ])
      expect(
        meta.validate({ name: 7, lastEdit, optCharKey: 'unknown' })
      ).toStrictEqual({
        name: 'Database 1',
        lastEdit: 0,
        optCharKey: undefined,
      })
  })
  test('patches cached entries without rereading storage or mutating previous snapshots', () => {
    const previous = database.displayDisc.get()
    const reads = vi.spyOn(Storage.prototype, 'getItem')
    try {
      database.dbMeta.set({ name: 'Updated' })
      database.displayDisc.set({ ascending: true })
      database.displayDisc.set((state) => {
        state.filterOption.showEquipped = false
      })
      expect(reads).not.toHaveBeenCalled()
    } finally {
      reads.mockRestore()
    }
    expect(previous.filterOption.showEquipped).toBe(true)
    const reloaded = new ZzzDatabase(dbIndex, dbStorage)
    expect(reloaded.dbMeta.get().name).toBe('Updated')
    expect(reloaded.displayDisc.get()).toMatchObject({
      ascending: true,
      filterOption: { showEquipped: false },
    })
  })
  test('DataEntry.set', () => {
    expect(database.dbMeta.get().name).toEqual('Database 1')

    database.dbMeta.set({ name: 'test' })
    expect(database.dbMeta.get().name).toEqual('test')

    database.dbMeta.set((dbMeta) => {
      dbMeta.name = `test ${dbMeta.name}`
    })
    expect(database.dbMeta.get().name).toEqual('test test')

    database.dbMeta.set(({ name }) => ({ name: `test ${name}` }))
    expect(database.dbMeta.get().name).toEqual('test test test')
  })
})
