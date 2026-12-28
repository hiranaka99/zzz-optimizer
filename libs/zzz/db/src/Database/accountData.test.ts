import {
  createTestSandboxStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import { ZzzDatabase } from './Database'
import { getSlotSummary, saveSlotSummary } from './slotSummary'
import { isUntouched } from './untouched'
import { importZOOD } from './upload'
import { file, importFile, newDatabase, upload } from './uploadTestUtils'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

const pull = (id: number | string, channelType = 2) => ({
  id: `17650000000000000${id}`,
  channelType,
  itemId: 1011,
  rank: 3,
  time: 1765000000,
})
const history = (...ids: number[]) => ({
  channels: [{ type: 2, readAt: 1766000000 }],
  pulls: ids.map((id) => pull(id)),
})
const mine = [
  { id: 1011, obtainedAt: 1720000000 },
  { id: 1021, obtainedAt: 1721000000 },
]
const account = {
  version: 1,
  gameVersion: '3.4',
  updatedAt: 1766000000,
  interKnotLevel: 60,
  items: [{ id: 100, count: 16000 }],
  bangboo: [
    {
      id: 54001,
      level: 60,
      promotion: 5,
      rank: 2,
      skills: [{ type: 2, level: 5 }],
      obtainedAt: 1730000000,
    },
  ],
  channels: [
    {
      id: 2001,
      type: 2,
      scheduleId: 2001050,
      cost: [{ itemId: 111, count: 1 }],
      featuredS: [1431],
      featuredA: [1011],
      pullsUntilS: 71,
      pullsUntilA: 4,
    },
  ],
  agents: mine,
  pullHistory: history(12, 11),
}
const pullIds = (db: ZzzDatabase) =>
  db.pullHistory.get().pulls.map(({ id }) => Number(id.slice(-2)))

test('a file with account data survives an export, a reload and a new slot', () => {
  const db = newDatabase()
  const result = importFile(db, upload({ accountData: account }))
  expect(result.accountData).toMatchObject({
    newPulls: 2,
    otherAccount: false,
    changed: true,
  })
  expect(file(db).accountData).toEqual(account)
  expect(new ZzzDatabase(1, db.storage).exportZOOD().accountData).toEqual(
    account
  )
  const other = newDatabase()
  importZOOD(other, file(db), false, false)
  expect(file(other).accountData).toEqual(account)
  // The same file again isn't an edit.
  const { lastEdit } = db.dbMeta.get()
  expect(lastEdit).toBeGreaterThan(0)
  vi.spyOn(Date, 'now').mockReturnValue(lastEdit + 1000)
  expect(
    importZOOD(db, upload({ accountData: account }), false, false).accountData
  ).toMatchObject({ newPulls: 0, changed: false })
  expect(db.dbMeta.get().lastEdit).toBe(lastEdit)
})

test('a slot without account data exports none, and other files keep it', () => {
  const db = newDatabase()
  expect(file(db)).not.toHaveProperty('accountData')
  expect(isUntouched(db)).toBe(true)
  db.accountData.receive(account)
  expect(isUntouched(db)).toBe(false)
  const { accountData } = importZOOD(db, upload({}), false, false)
  expect(accountData).toBeUndefined()
  expect(file(db).accountData).toEqual(account)
})

test('pulls add up, and a part that is left out stays', () => {
  const db = newDatabase()
  db.accountData.receive(account)
  const result = db.accountData.receive({
    version: 1,
    gameVersion: '3.4',
    updatedAt: 1766000100,
    items: [{ id: 100, count: 5 }],
    agents: mine,
    // Pull 11 is no longer listed.
    pullHistory: history(14, 13, 12),
  })
  expect(result).toMatchObject({ newPulls: 2, otherAccount: false })
  expect(pullIds(db)).toEqual([14, 13, 12, 11])
  expect(db.accountData.get()).toMatchObject({
    items: [{ id: 100, count: 5 }],
    interKnotLevel: 60,
    bangboo: account.bangboo,
  })
  // An update without any proof of the account must not cost the pulls.
  db.accountData.receive({ version: 1, updatedAt: 1766000200, items: [] })
  expect(db.accountData.get().items).toEqual([])
  expect(pullIds(db)).toHaveLength(4)
})

test('an older file only adds what is missing', () => {
  const db = newDatabase()
  const { bangboo, ...rest } = account
  db.accountData.receive(rest)
  db.accountData.receive({
    ...account,
    updatedAt: account.updatedAt - 100,
    items: [],
    pullHistory: {
      channels: [{ type: 2, readAt: 1 }],
      pulls: [{ ...pull(12), time: 5 }, pull(10)],
    },
  })
  expect(file(db).accountData).toEqual({
    ...account,
    pullHistory: history(12, 11, 10),
  })
})

test.each([
  ['obtained an Agent at another time', [{ id: 1011, obtainedAt: 5 }]],
  ['has none of the Agents', [{ id: 1031, obtainedAt: 5 }]],
])('data of an account that %s replaces all of it', (_, agents) => {
  const db = newDatabase()
  db.accountData.receive(account)
  const other = {
    version: 1,
    gameVersion: '3.4',
    updatedAt: 1,
    agents,
    pullHistory: history(20),
  }
  const result = db.accountData.receive(other)
  expect(result).toMatchObject({ newPulls: 1, otherAccount: true })
  expect(file(db).accountData).toEqual(other)
})

test('damaged parts and unknown fields are left out, a newer version entirely', () => {
  const db = newDatabase()
  expect(db.accountData.receive({ ...account, version: 2 })).toBeUndefined()
  for (const raw of [undefined, null, 'text', [], { version: 1 }])
    expect(db.accountData.receive(raw)).toBeUndefined()
  expect(db.accountData.isEmpty).toBe(true)
  db.accountData.receive({
    ...account,
    later: true,
    items: [{ id: 100, count: 16000, later: true }],
    bangboo: [{ id: 'Safety' }],
    pullHistory: { channels: [], pulls: [pull(12), { id: 'x' }] },
  })
  const { bangboo, pullHistory, ...rest } = account
  expect(file(db).accountData).toEqual(rest)
})

test('pulls are kept without the list of channels that were read', () => {
  const db = newDatabase()
  const { pulls } = account.pullHistory
  db.accountData.receive({ ...account, pullHistory: { pulls } })
  expect(db.pullHistory.get()).toEqual({ channels: [], pulls })
})

test('an item update leaves the stored pulls alone', () => {
  const db = newDatabase()
  db.accountData.receive(account)
  const write = vi.spyOn(db.storage, 'setString')
  const { pullHistory, ...parts } = account
  db.accountData.receive({ ...parts, items: [] })
  expect(write.mock.calls.map(([key]) => key)).toEqual(['zzz_accountData'])
})

test('full storage changes nothing in memory', () => {
  const db = newDatabase()
  db.accountData.receive(account)
  const before = file(db)
  vi.spyOn(db.storage, 'setString').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError')
  })
  expect(() =>
    db.accountData.receive({ ...account, pullHistory: history(13) })
  ).toThrow('full')
  expect(file(db)).toEqual(before)
})

test('a damaged row only costs that pull', () => {
  const storage = createTestSandboxStorage()
  new ZzzDatabase(1, storage).accountData.receive(account)
  const { channels, pulls } = storage.get('zzz_pullHistory')
  storage.set('zzz_pullHistory', { channels, pulls: [...pulls, 'broken'] })
  expect(pullIds(new ZzzDatabase(1, storage))).toEqual([12, 11])
})

test('slots swap their account data, and summaries count it', () => {
  const [first, second] = [
    newDatabase(),
    new ZzzDatabase(2, new SandboxStorage()),
  ]
  expect(saveSlotSummary(second).numPulls).toBeUndefined()
  second.accountData.receive(account)
  expect(second.swapStorage(first)).toBe(true)
  expect(file(second).accountData).toEqual(account)
  expect(new ZzzDatabase(2, second.storage).accountData.get()).toEqual(
    second.accountData.get()
  )
  expect(new ZzzDatabase(1, first.storage).accountData.isEmpty).toBe(true)
  saveSlotSummary(second)
  expect(getSlotSummary([first, second], 1)).toMatchObject({
    numItems: 1,
    numBangboo: 1,
    numPulls: 2,
  })
})
