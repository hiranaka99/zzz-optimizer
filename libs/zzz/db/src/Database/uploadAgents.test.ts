import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import type { IDisc } from '@genshin-optimizer/zzz/zood'
import { ZzzDatabase } from './Database'
import { currentDBVersion } from './migrate'

/** An upload as parsed from JSON, from a tool that gives its rows no IDs. */
function upload(data: object) {
  return JSON.parse(
    JSON.stringify({
      format: 'ZOD',
      dbVersion: currentDBVersion,
      version: 1,
      source: 'Scanner',
      ...data,
    })
  )
}

function newDatabase() {
  return new ZzzDatabase(1, createTestSandboxStorage())
}

const anby = {
  key: 'Anby',
  level: 50,
  promotion: 4,
  mindscape: 2,
  core: 3,
  dodge: 4,
  basic: 5,
  chain: 6,
  special: 7,
  assist: 7,
  potential: 1,
} as const

function disc(slotKey: '1' | '2' | '3' | '4'): IDisc {
  return {
    setKey: 'SwingJazz',
    rarity: 'S',
    level: 0,
    slotKey,
    mainStatKey: ({ 1: 'hp', 2: 'atk', 3: 'def', 4: 'hp_' } as const)[slotKey],
    substats: [],
    location: '',
    lock: false,
    trash: false,
  }
}

describe('uploading Agents', () => {
  it('imports Agents without an ID, and goes by the key if an ID differs', () => {
    const db = newDatabase()
    const nicole = { ...anby, key: 'Nicole', level: 40, promotion: 3 }
    db.importZOOD(
      upload({ characters: [anby, { ...nicole, id: 'agent_7' }] }),
      false,
      false
    )
    expect(db.chars.keys).toEqual(['Anby', 'Nicole'])
    expect(db.chars.get('Anby')).toMatchObject(anby)
    expect(db.chars.get('Nicole')).toMatchObject(nicole)
  })

  it('counts each Agent once, even if several pieces of their gear change', () => {
    const db = newDatabase()
    for (const key of ['Anby', 'Nicole', 'Billy', 'Koleda'] as const)
      db.chars.set(key, { ...anby, key })
    for (const slotKey of ['1', '2'] as const)
      db.discs.new({ ...disc(slotKey), location: 'Nicole' })
    const file = upload({
      characters: [
        { ...anby, basic: 6 },
        // The last row of an Agent wins.
        { ...anby, basic: 7 },
        { ...anby, key: 'Nicole' },
        { ...anby, key: 'Lucy' },
        { ...anby, key: 'NewAgent' },
      ],
      discs: [
        { ...disc('1'), location: 'Anby' },
        { ...disc('2'), location: 'Anby' },
        { ...disc('1'), level: 3, location: 'Nicole' },
        { ...disc('1'), level: 9, location: 'Lucy' },
        { ...disc('2'), level: 9, location: 'Lucy' },
        // Neither has a row of their own.
        { ...disc('2'), level: 6, location: 'Billy' },
        { ...disc('3'), location: 'Ellen' },
        { ...disc('4'), location: 'Ellen' },
      ],
      wengines: [
        { id: 'a', key: 'SteamOven', level: 60, location: 'Nicole' },
        { id: 'b', key: 'SteamOven', level: 60, location: 'Grace' },
      ],
    })
    const { importedDatabase, importResult } = db.previewZOOD(
      file,
      false,
      false
    )
    const { characters } = importResult
    const keys = (agents: { key: string }[]) =>
      agents.map(({ key }) => key).sort()
    expect(keys(characters.new)).toEqual(['Ellen', 'Grace', 'Lucy'])
    expect(characters.update).toEqual([{ ...anby, basic: 7 }])
    expect(keys(characters.unchanged)).toEqual(['Nicole'])
    expect(characters.invalid).toHaveLength(1)
    expect(characters.import).toBe(6)
    // Billy and Koleda have no row.
    expect(characters.notInImport).toBe(2)
    expect(characters.beforeMerge).toBe(4)
    expect(importedDatabase.chars.size).toBe(7)
    expect(db.importZOOD(file, false, false)).toEqual(importResult)
    expect(db.chars.values).toEqual(importedDatabase.chars.values)
  })

  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ])(
    'keeps Agents that are not in the file (keepNotInImport: %s, ignoreDups: %s)',
    (keepNotInImport, ignoreDups) => {
      const db = newDatabase()
      db.chars.set('Nicole', { ...anby, key: 'Nicole' })
      const { characters } = db.importZOOD(
        upload({ characters: [anby], discs: [disc('1')] }),
        keepNotInImport,
        ignoreDups
      )
      expect(db.chars.keys).toEqual(['Nicole', 'Anby'])
      expect(characters).toMatchObject({
        new: [anby],
        update: [],
        remove: [],
        notInImport: 1,
      })
    }
  )

  it('counts a change of any of their values as an update, also to a lower one', () => {
    const { key, ...values } = anby
    for (const field of Object.keys(values) as (keyof typeof values)[]) {
      const db = newDatabase()
      db.chars.set(key, anby)
      // Level 50 is only possible with promotion 4 or 5.
      const value = field === 'promotion' ? 5 : values[field] - 1
      const row = { ...anby, [field]: value }
      const { characters } = db.importZOOD(
        upload({ characters: [row] }),
        false,
        false
      )
      expect(characters.update).toHaveLength(1)
      expect(characters.update[0][field]).toBe(value)
      expect(db.chars.get(key)?.[field]).toBe(value)
    }
  })

  it('keeps the stored Potential if a row has none', () => {
    const db = newDatabase()
    db.chars.set('Anby', anby)
    const { potential, ...row } = anby
    const { characters } = db.importZOOD(
      upload({ characters: [row] }),
      false,
      false
    )
    expect(characters.unchanged).toEqual([anby])
    db.importZOOD(
      upload({ characters: [{ ...row, mindscape: 3 }] }),
      false,
      false
    )
    expect(db.chars.get('Anby')).toMatchObject({ mindscape: 3, potential })
  })
})
