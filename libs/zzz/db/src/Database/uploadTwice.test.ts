import type { IDisc, IWengine } from '@genshin-optimizer/zzz/schema'
import { importZOOD } from './upload'
import {
  content,
  importFile,
  newDatabase,
  stopClock,
  unordered,
  upload,
} from './uploadTestUtils'

const disc: IDisc = {
  setKey: 'SwingJazz',
  rarity: 'S',
  level: 3,
  slotKey: '4',
  mainStatKey: 'hp_',
  substats: [],
  location: '',
  lock: false,
  trash: false,
}
const lines = (...upgrades: number[]) =>
  upgrades.map((upgrades, i) => ({
    key: (['atk_', 'crit_', 'def_'] as const)[i],
    upgrades,
  }))
const short: IDisc = { ...disc, substats: lines(1) }
const long: IDisc = { ...disc, substats: lines(1, 1) }

/** Always the same numbers from 0 to 1 for a seed (mulberry32). */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

const shuffled = <T>(list: readonly T[], random: () => number) =>
  list
    .map((item) => ({ item, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item)

/** Gear with so few differences that most of it could match several rows. */
function randomGear(random: () => number) {
  const pick = <T>(options: readonly T[]) =>
    options[Math.floor(random() * options.length)]
  const list = <T>(gear: () => T) =>
    Array.from({ length: 1 + Math.floor(random() * 5) }, gear)
  const flags = () => ({
    location: pick(['', '', 'Anby', 'Billy', 'Nicole'] as const),
    lock: pick([true, false]),
  })
  return {
    discs: list(
      (): IDisc => ({
        ...disc,
        ...flags(),
        level: pick([3, 3, 6]),
        substats: lines(...[pick([1, 1, 2]), 1, 1].slice(0, pick([1, 2, 3]))),
        trash: pick([true, false, false]),
      })
    ),
    wengines: list(
      (): IWengine => ({
        key: 'DeepSeaVisitor',
        level: 60,
        modification: 5,
        phase: pick([1, 1, 2]),
        ...flags(),
      })
    ),
  }
}
type Gear = ReturnType<typeof randomGear>

function store({ discs, wengines }: Partial<Gear>) {
  const db = newDatabase()
  for (const disc of discs ?? []) db.discs.new(disc)
  for (const wengine of wengines ?? []) db.wengines.new(wengine)
  return db
}

/** What another tool's file can leave out, which stays as it is stored. */
const leftOut = {
  nothing: () => ({}),
  owners: () => ({ location: undefined }),
  locks: () => ({ lock: undefined }),
  'some locks': (i: number) => (i % 2 ? { lock: undefined } : {}),
  trash: () => ({ trash: undefined }),
  'some trash': (i: number) => (i % 2 ? { trash: undefined } : {}),
  'owners, locks and trash': () => ({
    location: undefined,
    lock: undefined,
    trash: undefined,
  }),
}
const files = Object.entries(leftOut).flatMap(([name, change]) =>
  [true, false].map((keep) => ({ name, change, keep }))
)
function scan(gear: Gear, change: (i: number) => object) {
  const rows = (list: object[]) =>
    list.map((row, i) => ({ ...row, id: undefined, ...change(i) }))
  return upload(
    { discs: rows(gear.discs), wengines: rows(gear.wengines) },
    'Scanner'
  )
}

describe('discs whose substats are the start of those of another one', () => {
  it.each([
    ['shorter first', [short, long]],
    ['longer first', [long, short]],
  ])('each match their own row, whatever the order: %s', (_, stored) => {
    for (const rows of [
      [short, long],
      [long, short],
    ])
      for (const keep of [true, false]) {
        const db = store({ discs: stored })
        const before = unordered(db)
        const file = upload({ discs: rows }, 'Scanner')
        const { discs } = importFile(db, file, { keep })
        expect(unordered(db)).toEqual(before)
        expect(discs.unchanged).toHaveLength(2)
        expect(discs.new).toHaveLength(0)
      }
  })

  it('leave the disc of an Agent to its identical row, even if that is no longer theirs', () => {
    const db = store({ discs: [{ ...long, location: 'Anby' }] })
    const file = upload(
      { discs: [{ ...short, location: 'Anby' }, long] },
      'Scanner'
    )
    importFile(db, file)
    expect(db.discs.get('zzz_disc_0')).toMatchObject(long)
    expect(db.discs.get('zzz_disc_1')).toMatchObject({
      ...short,
      location: 'Anby',
    })
  })
})

it('gives a disc to an Agent from the spare copies, not from another Agent', () => {
  for (const stored of [
    [{ ...long, location: 'Nicole' }, long],
    [long, { ...long, location: 'Nicole' }],
  ] as const) {
    const db = store({ discs: [...stored] })
    const file = upload({ discs: [{ ...long, location: 'Anby' }] }, 'Scanner')
    importFile(db, file, { keep: true })
    expect(db.discs.values.map(({ location }) => location).sort()).toEqual([
      'Anby',
      'Nicole',
    ])
  }
})

it('keeps identical discs in the same order on each upload', () => {
  const db = store({})
  const file = upload({ discs: [long, short, long] }, 'Scanner')
  importFile(db, file)
  const once = content(db)
  importFile(db, file)
  expect(content(db)).toEqual(once)
})

it('stays identical when uploading duplicate shorter rows against a stored longer disc', () => {
  stopClock()
  const db = store({ discs: [long] })
  const file = upload({ discs: [short, short] }, 'Scanner')
  importFile(db, file)
  const once = content(db)
  const { discs } = importFile(db, file)
  expect(discs.unchanged).toHaveLength(2)
  expect(content(db)).toEqual(once)
})

it('keeps the last disc that a file gives to an Agent for one slot, on each upload', () => {
  const db = store({})
  const worn = { ...long, location: 'Anby' }
  const file = upload({ discs: [worn, worn] }, 'Scanner')
  importFile(db, file)
  const once = content(db)
  expect(once.discs).toMatchObject([long, worn])
  importFile(db, file)
  expect(content(db)).toEqual(once)
})

describe.each(files)(
  'a file from another tool that leaves out $name (keep: $keep)',
  ({ change, keep }) => {
    it('gives the same database when uploaded again', () => {
      stopClock()
      for (let seed = 0; seed < 100; seed++) {
        const random = seeded(seed)
        const db = store(randomGear(random))
        const file = scan(randomGear(random), change)
        importZOOD(db, file, keep, false)
        const once = content(db)
        const { discs, wengines } = importZOOD(db, file, keep, false)
        expect(content(db), `seed ${seed}`).toEqual(once)
        for (const counts of [discs, wengines])
          expect(counts.unchanged, `seed ${seed}`).toHaveLength(counts.import)
      }
    })

    it('changes nothing if it lists what is stored', () => {
      stopClock()
      for (let seed = 0; seed < 100; seed++) {
        const random = seeded(seed)
        const db = store(randomGear(random))
        const before = unordered(db)
        const file = scan(
          {
            discs: shuffled(db.discs.values, random),
            wengines: shuffled(db.wengines.values, random),
          },
          change
        )
        importZOOD(db, file, keep, false)
        expect(unordered(db), `seed ${seed}`).toEqual(before)
      }
    })
  }
)
