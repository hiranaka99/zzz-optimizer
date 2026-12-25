import type { IDisc } from '@genshin-optimizer/zzz/zood'
import { applyBuildEquip, planBuildEquip, undoBuildEquip } from './buildEquip'
import { ZzzDatabase } from './Database'
import { initialWengine } from './DataManagers/WengineDataManager'
import { validatedDelta } from './liveImport/snapshot'
import { loadLiveImport } from './liveImport/storage'
import {
  importFile,
  newDatabase,
  squadWithResults,
  upload,
} from './uploadTestUtils'

beforeAll(loadLiveImport)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
})
afterEach(() => {
  vi.useRealTimers()
})

const day = (n: number) => new Date(2026, 0, n).getTime()

const disc: IDisc = {
  setKey: 'SwingJazz',
  rarity: 'S',
  level: 0,
  slotKey: '6',
  mainStatKey: 'enerRegen_',
  substats: [
    { key: 'atk_', upgrades: 1 },
    { key: 'crit_', upgrades: 1 },
    { key: 'hp_', upgrades: 1 },
  ],
  location: '',
  lock: false,
  trash: false,
}
const levelled: IDisc = {
  ...disc,
  level: 3,
  substats: [...disc.substats, { key: 'def_', upgrades: 1 }],
}
/** Another disc than the one above, whatever its level. */
const other: IDisc = { ...disc, setKey: 'AstralVoice' }

/** A dated and an undated disc that are otherwise the same. */
function setup() {
  const db = newDatabase()
  vi.setSystemTime(day(1))
  const dated = db.discs.new(disc)
  const undated = 'zzz_disc_7'
  db.discs.set(undated, disc)
  vi.setSystemTime(day(9))
  return { db, dated, undated }
}
/** The day each disc was added, by its ID. The same after a reload. */
function days(db: ZzzDatabase) {
  const read = ({ discs }: ZzzDatabase) =>
    Object.fromEntries(
      discs.values.map(({ id, addedDate }) => [
        id,
        addedDate && new Date(addedDate).getDate(),
      ])
    )
  const current = read(db)
  expect(read(new ZzzDatabase(1, db.storage))).toEqual(current)
  return current
}
const kept = { zzz_disc_0: 1, zzz_disc_7: undefined }

it('keeps the date of a disc, or keeps it without one, through every edit', () => {
  const { db, dated, undated } = setup()
  expect(days(db)).toEqual(kept)
  // The editor can save values that it copied from another disc.
  const copied = { ...levelled, addedDate: day(5) }
  for (const id of [dated, undated]) {
    db.discs.set(id, copied)
    db.discs.set(id, { ...copied, setKey: 'ChaosJazz', addedDate: undefined })
    db.discs.set(id, { lock: true })
    db.discs.set(id, () => ({ location: 'Anby', addedDate: day(6) }))
  }
  // The second one took the place of the first.
  db.discs.set(dated, { location: 'Anby' })
  db.chars.remove('Anby')
  expect(days(db)).toEqual(kept)
})

it('keeps the dates when a build is equipped and undone', () => {
  const { db, dated, undated } = setup()
  const wengineId = db.wengines.new(initialWengine('SteamOven'))
  db.discs.set(undated, { location: 'Anby' })
  const plan = planBuildEquip(
    db,
    'Anby',
    {
      wengineId,
      discIds: {
        1: undefined,
        2: undefined,
        3: undefined,
        4: undefined,
        5: undefined,
        6: dated,
      },
    },
    { allowEmptySlots: true }
  )!
  const change = applyBuildEquip(db, plan)
  if (typeof change === 'string') throw Error(change)
  expect(db.discs.get(dated)?.location).toBe('Anby')
  expect(days(db)).toEqual(kept)
  expect(undoBuildEquip(db, change)).toBeUndefined()
  expect(db.discs.get(undated)?.location).toBe('Anby')
  expect(days(db)).toEqual(kept)
})

/** A file with these discs, the first with the ID of the dated disc. */
const file = (discs: object[], source?: string) =>
  upload(
    { discs: discs.map((d, i) => ({ id: `zzz_disc_${i}`, ...d })) },
    source
  )

describe('an upload', () => {
  it('dates all its new discs with the same time, and no others', () => {
    // Another tool's IDs and dates mean nothing here.
    const rows = [
      disc,
      { ...other, addedDate: day(3) },
      { ...disc, addedDate: day(3) },
      { ...other, slotKey: '5', mainStatKey: 'def_' },
    ]
    for (const ignoreDups of [false, true]) {
      const { db } = setup()
      const before = days(db)
      importFile(db, file(rows, 'Scanner'), { keep: true, ignoreDups })
      const { zzz_disc_0, zzz_disc_7, ...added } = days(db)
      expect({ zzz_disc_0, zzz_disc_7 }).toEqual(before)
      expect(Object.values(added)).toEqual(Array(ignoreDups ? 4 : 2).fill(9))
    }
  })

  it.each([
    ['the same', disc],
    ['levelled', levelled],
    ['moved', { ...disc, location: 'Anby' }],
    ['locked', { ...disc, lock: true }],
  ])('keeps the date of a matched disc, or that it has none: %s', (_, row) => {
    for (const source of ['Scanner', undefined]) {
      const { db } = setup()
      importFile(db, file([row, row], source))
      expect(Object.values(days(db)).sort()).toEqual([1, undefined])
    }
  })

  it('keeps the date of a disc that gets a new ID', () => {
    const { db } = setup()
    // Its ID goes to another disc, or it takes the one from the file.
    importFile(db, file([{ ...other, addedDate: day(4) }]), { keep: true })
    expect(days(db)).toEqual({
      zzz_disc_0: 4,
      zzz_disc_7: undefined,
      zzz_disc_2: 1,
    })
    importFile(db, file([{ ...disc, id: 'zzz_disc_20', addedDate: day(4) }]))
    expect(days(db)).toEqual({ zzz_disc_20: 1 })
  })
})

describe('a backup', () => {
  it('restores every date, and none for discs without one', () => {
    const { db } = setup()
    db.discs.new(other)
    const backup = JSON.parse(JSON.stringify(db.exportZOOD()))
    const dates = { ...kept, zzz_disc_2: 9 }
    vi.setSystemTime(day(20))
    const empty = newDatabase()
    importFile(empty, backup)
    expect(days(empty)).toEqual(dates)
    importFile(empty, backup)
    expect(days(empty)).toEqual(dates)
  })

  it('gives a matched disc its date only if that has none', () => {
    const { db } = setup()
    const rows = [disc, { ...disc, id: 'zzz_disc_7' }]
    const { discs } = importFile(
      db,
      file(rows.map((d) => ({ ...d, addedDate: day(5) })))
    )
    expect(discs.unchanged).toHaveLength(2)
    expect(days(db)).toEqual({ zzz_disc_0: 1, zzz_disc_7: 5 })
  })

  it.each([[0], [-day(1)], [1.5], [null], ['2026-01-05'], [1e16], [{}]])(
    'keeps a disc with the invalid date %j, but without the date',
    (date) => {
      const db = newDatabase()
      const { discs } = importFile(db, file([{ ...disc, addedDate: date }]))
      expect(discs.invalid).toEqual([])
      expect(days(db)).toEqual({ zzz_disc_0: undefined })
    }
  )
})

it('does not tell apart discs that only differ in their date', () => {
  const { db, dated, undated } = setup()
  expect(db.discs.duplicateCopyIds).toEqual([[dated, undated]])
  expect(db.discs.findDuplicateGroups()).toHaveLength(1)
  const { duplicated } = db.discs.findDups({ ...disc, addedDate: day(5) })
  expect(duplicated).toHaveLength(2)

  // Search results with one copy are the same as with the other.
  const discs = [dated, undated].map((id) => ({ ...db.discs.get(id) }))
  const squad = (id: string) =>
    squadWithResults({
      id: 'zzz_generatedBuildList_0',
      buildDate: 1,
      builds: [{ value: 1, discIds: { 6: id } }],
    })
  importFile(db, upload({ discs, ...squad(dated) }))
  const { squads } = importFile(db, upload({ discs, ...squad(undated) }))
  expect(squads.unchanged).toEqual(['Anby'])
})

describe('Live Import', () => {
  type Row = Partial<Omit<IDisc, 'addedDate'>> & { n: number }
  const session = {
    protocolVersion: 1,
    runId: 'run-1',
    captureSession: 1,
    account: {
      status: 'verified',
      id: 'America:10000001',
      region: 'America',
      uid: 10000001,
    },
  }
  const discRow = ({ n, ...changes }: Row) => ({
    ...disc,
    ...changes,
    id: `disc:${n}`,
  })
  const anby = {
    id: 'Anby',
    key: 'Anby',
    specialty: 'stun',
    level: 1,
    promotion: 0,
    mindscape: 0,
    core: 0,
    basic: 1,
    special: 1,
    dodge: 1,
    chain: 1,
    assist: 1,
  }
  const snapshot = (seq: number, ...rows: Row[]) => ({
    ...session,
    type: 'snapshot',
    seq,
    agents: [anby],
    discs: rows.map(discRow),
    wengines: [],
  })

  it.each(['auto', 'mirror'] as const)(
    'dates the new discs of the first sync and of each update together: %s',
    (choice) => {
      const { db } = setup()
      // Two match the stored discs, whatever their dates, and two are new.
      const first = snapshot(
        1,
        { n: 1 },
        { n: 2 },
        { n: 3, setKey: 'AstralVoice' },
        { n: 4, setKey: 'ChaosJazz' }
      )
      const review = db.liveImport.preview(first, choice)
      if (typeof review === 'string') throw Error(review)
      expect(db.liveImport.apply(first, review)).toBe('applied')
      const synced = { ...kept, zzz_disc_2: 9, zzz_disc_3: 9 }
      expect(days(db)).toEqual(synced)

      vi.setSystemTime(day(10))
      const delta = validatedDelta.parse({
        ...session,
        type: 'delta',
        baseSeq: 1,
        seq: 2,
        discs: {
          upsert: [
            { n: 1, ...levelled },
            { n: 2, location: 'Anby' as const },
            { n: 3, ...levelled, setKey: 'AstralVoice' as const },
            { n: 5, setKey: 'ProtoPunk' as const },
            { n: 6, setKey: 'WoodpeckerElectro' as const },
          ].map(discRow),
        },
      })
      expect(db.liveImport.applyDelta(delta)).toBe('applied')
      expect(db.discs.values.filter(({ level }) => level === 3)).toHaveLength(2)
      const updated = { ...synced, zzz_disc_4: 10, zzz_disc_5: 10 }
      expect(days(db)).toEqual(updated)

      // A complete sync after a reload, which moves one and adds another.
      vi.setSystemTime(day(11))
      const reloaded = new ZzzDatabase(1, db.storage)
      const later = snapshot(
        3,
        { n: 1, ...levelled, location: 'Anby' },
        { n: 2 },
        { n: 3, setKey: 'AstralVoice' },
        { n: 5, setKey: 'ProtoPunk' },
        { n: 6, setKey: 'WoodpeckerElectro' },
        { n: 7, setKey: 'ShockstarDisco' }
      )
      expect(reloaded.liveImport.apply(later)).toBe('applied')
      const { zzz_disc_3, ...rest } = updated
      expect(Object.values(days(reloaded)).sort()).toEqual(
        [...Object.values(rest), 11].sort()
      )
    }
  )
})
