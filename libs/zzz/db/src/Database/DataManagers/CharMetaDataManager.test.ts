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

  it('keeps the setting when a file does not mention it', () => {
    for (const keep of [true, false]) {
      const db = newDatabase()
      db.charMeta.set('Anby', { description: 'Mine' })
      const before = backup(db)
      db.charMeta.set('Anby', { keepGear: true })
      const { squads } = importFile(db, before, { keep })
      expect(keepsGear(db)).toBe(true)
      expect(squads.keepGearOn).toEqual([])
      expect(squads.keepGearOff).toEqual([])
    }
  })

  it('keeps the setting when a row has an invalid keepGear value', () => {
    for (const keep of [true, false]) {
      const db = newDatabase()
      db.charMeta.set('Anby', { description: 'Mine', keepGear: true })
      const file = backup(db)
      file.charMetas[0].keepGear = 'yes'
      const { squads } = importFile(db, file, { keep })
      expect(keepsGear(db)).toBe(true)
      expect(squads.keepGearOn).toEqual([])
      expect(squads.keepGearOff).toEqual([])
    }
  })

  it('turns it off only when the file explicitly says false and deleting is on', () => {
    const other = newDatabase()
    other.charMeta.set('Anby', { description: 'Theirs', keepGear: false })
    for (const keep of [true, false]) {
      const db = newDatabase()
      db.charMeta.set('Anby', { description: 'Mine', keepGear: true })
      const { squads } = importFile(db, backup(other), { keep })
      expect(keepsGear(db)).toBe(keep)
      expect(squads.keepGearOn).toEqual([])
      expect(squads.keepGearOff).toEqual(keep ? [] : ['Anby'])
    }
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
      const { squads } = importFile(db, backup(other), { keep: true })
      expect(db.charMeta.get('Anby')).toMatchObject({
        description: 'Mine',
        keepGear: result,
      })
      expect(squads.keepGearOn).toEqual(result ? ['Anby'] : [])
      expect(squads.keepGearOff).toEqual([])
    }
  )

  it('leaves keepGear unset when restoring an older backup into an empty slot', () => {
    const source = newDatabase()
    source.charMeta.set('Anby', { description: 'Mine' })
    const db = newDatabase()
    const { squads } = importFile(db, backup(source))
    expect(keepsGear(db)).toBeUndefined()
    expect(squads.keepGearOn).toEqual([])
    expect(squads.keepGearOff).toEqual([])
  })

  it('ignores charMetas rows for unknown Agents', () => {
    const db = newDatabase()
    const file = backup(db)
    file.charMetas.push({ id: 'NewAgent', keepGear: true })
    const { squads } = importFile(db, file)
    expect(db.charMeta.keys).toEqual([])
    expect(squads.keepGearOn).toEqual([])
    expect(squads.keepGearOff).toEqual([])
  })
})
