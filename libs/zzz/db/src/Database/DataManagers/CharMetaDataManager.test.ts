import { ZzzDatabase } from '../Database'
import { importFile, newDatabase } from '../uploadTestUtils'

const backup = (db: ZzzDatabase) => JSON.parse(JSON.stringify(db.exportZOOD()))
const keepsGear = (db: ZzzDatabase) => db.charMeta.get('Anby').keepGear

describe('whether an Agent’s gear is kept', () => {
  it('is unset at first, also in data from before the setting', () => {
    const db = newDatabase()
    expect(keepsGear(db)).toBeUndefined()
    db.storage.set('zzz_charMeta_Anby', { description: 'Mine' })
    const loaded = new ZzzDatabase(1, db.storage)
    expect(loaded.charMeta.get('Anby').description).toBe('Mine')
    expect(keepsGear(loaded)).toBeUndefined()
  })

  it.each([true, false])(
    'survives other changes, a reload and a backup: %s',
    (keepGear) => {
      const db = newDatabase()
      db.charMeta.set('Anby', { keepGear })
      db.charMeta.set('Anby', { description: 'Mine' })
      db.charMeta.set('Anby', { collapsedOptCategories: ['a'] })
      const reloaded = new ZzzDatabase(1, db.storage)
      expect(keepsGear(reloaded)).toBe(keepGear)
      const restored = newDatabase()
      importFile(restored, backup(reloaded))
      expect(restored.charMeta.get('Anby')).toMatchObject({
        keepGear,
        description: 'Mine',
        collapsedOptCategories: ['a'],
      })
    }
  )

  it('ignores a value that isn’t a yes or no', () => {
    const db = newDatabase()
    db.storage.set('zzz_charMeta_Anby', { description: 'Mine', keepGear: 'x' })
    const loaded = new ZzzDatabase(1, db.storage)
    expect(loaded.charMeta.get('Anby').description).toBe('Mine')
    expect(keepsGear(loaded)).toBeUndefined()
  })

  it('goes back to unset with a backup from before it was set', () => {
    const db = newDatabase()
    db.charMeta.set('Anby', { description: 'Mine' })
    const before = backup(db)
    db.charMeta.set('Anby', { keepGear: true })
    importFile(db, before)
    expect(keepsGear(db)).toBeUndefined()
  })

  it.each([
    { mine: undefined, result: true },
    { mine: false, result: false },
  ])(
    'comes from an upload without deleting only if the player never set it: $mine',
    ({ mine, result }) => {
      const db = newDatabase()
      db.charMeta.set('Anby', { description: 'Mine', keepGear: mine })
      const other = newDatabase()
      other.charMeta.set('Anby', { description: 'Theirs', keepGear: true })
      importFile(db, backup(other), { keep: true })
      expect(db.charMeta.get('Anby')).toMatchObject({
        description: 'Mine',
        keepGear: result,
      })
    }
  )
})
