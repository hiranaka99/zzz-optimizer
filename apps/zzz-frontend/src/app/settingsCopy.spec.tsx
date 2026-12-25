import {
  DBLocalStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import {
  compressToB64Gzip,
  unzipFromB64Gzip,
} from '@genshin-optimizer/common/util'
import {
  allDiscSetKeys,
  allDiscSubStatKeys,
} from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase, isUntouched } from '@genshin-optimizer/zzz/db'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { renderOptimize } from './optimizeTestUtils'
import {
  changeRevision,
  disc,
  linked,
  openUpload,
  otherTabEvent,
  savedSlot,
  settings,
  slowWait,
  stubLiveImport,
} from './settingsTestUtils'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
})

type Slot = 1 | 2
const savedAt = new Date(2026, 9, 5, 12, 30)

/** A slot with every kind of data, saved as the app would. */
async function fillSlot(slot: Slot) {
  const db = new ZzzDatabase(
    slot,
    slot === 1 ? new DBLocalStorage(localStorage) : new SandboxStorage()
  )
  db.chars.getOrCreate('Billy')
  const worn = db.discs.new({ ...disc, location: 'Anby', lock: true })
  db.discs.new({ ...disc, setKey: 'SwingJazz', trash: true })
  db.discs.new({ ...disc, slotKey: '2', mainStatKey: 'atk' })
  const wengineId = db.wengines.new({
    key: 'SteamOven',
    level: 50,
    modification: 4,
    phase: 2,
    location: 'Anby',
    lock: true,
  })
  const optConfigId = db.optConfigs.new({
    levelLow: 3,
    generatedBuildListId: db.generatedBuildList.new({
      buildDate: 5,
      builds: [
        {
          value: 7,
          wengineId,
          discIds: {
            '1': worn,
            '2': undefined,
            '3': undefined,
            '4': undefined,
            '5': undefined,
            '6': undefined,
          },
        },
      ],
    }),
  })
  db.teams.set('Anby', {
    teammates: [
      { characterKey: 'Anby', optConfigId },
      { characterKey: 'Billy' },
    ],
    enemyDef: 800,
  })
  db.charMeta.set('Anby', { description: 'My note', keepGear: true })
  db.displayDisc.set({ ascending: true })
  db.dbMeta.set({ name: 'Mine', lastEdit: 1000 })
  await db.toExtraLocalDB()
}

/** The same discs each time. They vary, so that they compress like real ones. */
function addDiscs(db: ZzzDatabase, count: number) {
  let seed = 1
  const random = (max: number) => {
    seed = (seed * 48271) % 2147483647
    return seed % max
  }
  for (let i = 0; i < count; i++) {
    const keys = allDiscSubStatKeys.filter((key) => key !== disc.mainStatKey)
    db.discs.new({
      ...disc,
      setKey: allDiscSetKeys[random(allDiscSetKeys.length)],
      level: random(16),
      substats: [0, 1, 2, 3].map(() => ({
        key: keys.splice(random(keys.length), 1)[0],
        upgrades: 1 + random(3),
      })),
      lock: !random(2),
    })
  }
}

const content = (slot: Slot) =>
  JSON.parse(JSON.stringify(savedSlot(slot).exportZOOD()))

const card = (slot: Slot) =>
  within(
    screen
      .getAllByText('Upload')
      [slot - 1].closest<HTMLElement>('.MuiCard-root')!
  )
const button = (slot: Slot, label: string) =>
  card(slot).getByText(label).closest('button')!
const copyText = (slot: Slot) =>
  card(slot)
    .queryByRole('group', { name: 'Saved copy' })
    ?.textContent?.replace(/\s+/g, ' ')

/** Replaces the slot with a file that has only one new disc, or `numDiscs`. */
async function upload(slot: Slot, numDiscs?: number) {
  fireEvent.click(
    await openUpload(
      slot,
      numDiscs ? (db) => addDiscs(db, numDiscs) : undefined
    )
  )
  await waitFor(
    () => expect(savedSlot(slot).discs.size).toBe(numDiscs ?? 1),
    slowWait
  )
  await waitFor(
    () => expect(screen.queryByText('Update Database')).toBeNull(),
    slowWait
  )
}

async function deleteSlot(slot: Slot) {
  fireEvent.click(button(slot, 'Delete'))
  await waitFor(
    () => expect(card(slot).getByDisplayValue(`Database ${slot}`)).toBeTruthy(),
    slowWait
  )
}

async function restore(slot: Slot, name = 'Mine') {
  fireEvent.click(button(slot, 'Restore'))
  await waitFor(
    () => expect(savedSlot(slot).dbMeta.get().name).toBe(name),
    slowWait
  )
  await waitFor(
    () => expect(button(slot, 'Restore').disabled).toBe(false),
    slowWait
  )
}

it.each([
  ['active', 1],
  ['inactive', 2],
] as const)(
  'undoes an upload to the %s slot with Restore after a reload',
  {
    timeout: 30000,
  },
  async (_state, slot) => {
    await fillSlot(slot)
    const before = content(slot)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.spyOn(Date, 'now').mockReturnValue(savedAt.getTime())
    const view = settings()
    expect(copyText(slot)).toBeUndefined()
    await upload(slot)
    expect(content(slot)).not.toEqual(before)
    view.unmount()

    settings()
    expect(copyText(slot)).toContain(savedAt.toLocaleString())
    expect(copyText(slot)).toContain('Agents: 2')
    expect(copyText(slot)).toContain('Discs: 3')
    expect(copyText(slot)).toContain('W-Engines: 1')
    await restore(slot)
    expect(content(slot)).toEqual(before)
    expect(card(slot).getByDisplayValue('Mine')).toBeTruthy()
  }
)

const liveImportCopy = 'zzzLiveImportBackup_1'

it('asks before a restore, and a second restore returns to the start', {
  timeout: 30000,
}, async () => {
  await fillSlot(1)
  localStorage.setItem(liveImportCopy, '"original"')
  const before = content(1)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  settings()
  await upload(1)
  const uploaded = content(1)
  const stored = { ...localStorage }
  fireEvent.click(button(1, 'Restore'))
  expect(confirm.mock.calls).toEqual([
    [
      'Replace everything in "Uploaded" with the saved copy? What you have now becomes the new copy, so you can undo this.',
    ],
  ])
  expect({ ...localStorage }).toEqual(stored)

  confirm.mockReturnValue(true)
  await restore(1)
  expect(content(1)).toEqual(before)
  // The upload kept the Agents and W-Engines that its file didn't have.
  expect(copyText(1)).toContain('Agents: 2 · Discs: 1 · W-Engines: 1')
  await restore(1, 'Uploaded')
  expect(content(1)).toEqual(uploaded)
  expect(copyText(1)).toContain('Agents: 2 · Discs: 3 · W-Engines: 1')
  await restore(1)
  expect(content(1)).toEqual(before)
  expect(localStorage.getItem(liveImportCopy)).toBe('"original"')
})

it('keeps the copy from before the last of two uploads', {
  timeout: 30000,
}, async () => {
  await fillSlot(1)
  localStorage.setItem(liveImportCopy, '"original"')
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  settings()
  await upload(1)
  const first = content(1)
  // The upload would otherwise not change anything.
  fireEvent.change(card(1).getByDisplayValue('Uploaded'), {
    target: { value: 'First' },
  })
  fireEvent.blur(card(1).getByDisplayValue('First'))
  await upload(1)
  await restore(1, 'First')
  expect(content(1)).toMatchObject({
    discs: first.discs,
    characters: first.characters,
  })
  expect(localStorage.getItem(liveImportCopy)).toBe('"original"')
})

it('keeps each copy on the card of its own database when slots are swapped', {
  timeout: 30000,
}, async () => {
  await fillSlot(1)
  const inactive = new ZzzDatabase(2, new SandboxStorage())
  inactive.dbMeta.set({ name: 'Other' })
  inactive.chars.getOrCreate('Nicole')
  inactive.chars.set('Nicole', { level: 50 })
  await inactive.toExtraLocalDB()
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  const view = settings()
  await upload(1)
  await upload(2)
  fireEvent.click(button(2, 'Swap'))
  view.unmount()
  settings()
  expect(card(2).getByText('Current Database')).toBeTruthy()
  // Only the second database has Nicole.
  expect(savedSlot(1).chars.keys).not.toContain('Nicole')
  expect(savedSlot(2).chars.keys).toEqual(['Nicole'])
  expect(copyText(1)).toContain('Agents: 2 · Discs: 3 · W-Engines: 1')
  expect(copyText(2)).toContain('Agents: 1 · Discs: 0 · W-Engines: 0')
  await restore(1)
  await restore(2, 'Other')
  expect(savedSlot(1).discs.size).toBe(3)
  expect(savedSlot(1).charMeta.get('Anby').description).toBe('My note')
  expect(savedSlot(2).chars.keys).toEqual(['Nicole'])
  expect(savedSlot(2).discs.size).toBe(0)
})

it('deletes only the copy with Delete copy', {
  timeout: 30000,
}, async () => {
  await fillSlot(1)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  const view = settings()
  await upload(1)
  const stored = { ...localStorage }
  fireEvent.click(button(1, 'Delete copy'))
  expect(confirm.mock.calls).toEqual([
    [
      'Delete the saved copy? "Uploaded" stays as it is, but you can no longer restore what the copy contains.',
    ],
  ])
  expect({ ...localStorage }).toEqual(stored)
  confirm.mockReturnValue(true)
  fireEvent.click(button(1, 'Delete copy'))
  expect(copyText(1)).toBeUndefined()
  const { zzz_extraDatabaseCopy_1, ...rest } = stored
  expect(zzz_extraDatabaseCopy_1).toBeTruthy()
  expect({ ...localStorage }).toEqual(rest)
  view.unmount()
  settings()
  expect(copyText(1)).toBeUndefined()
})

const text = {
  liveImport:
    'Live Import now manages this inventory, so nothing was restored. Turn off Live Import in Settings to restore the copy.',
  changed:
    'Your saved databases changed in the meantime, so nothing was done. Check the saved copy, then try again.',
  unreadable:
    "This copy can't be read. It is damaged or from a newer version of Zenless Optimizer. Nothing was changed.",
  notSaved:
    'Could not save this inventory. Check browser storage, then try again.',
}

/** Uploads to the slot, then links it to an account as another tab would. */
async function linkUploadedSlot(slot: Slot) {
  await fillSlot(slot)
  const view = settings()
  await upload(slot)
  view.unmount()
  await linkSlot(slot)
}

async function linkSlot(slot: Slot) {
  if (slot === 1) localStorage.setItem('zzz_liveImport', linked(1))
  else {
    const db = savedSlot(2)
    db.storage.setString('zzz_liveImport', linked(2))
    await new ZzzDatabase(2, db.storage).toExtraLocalDB()
  }
}

/** Runs `change` while the next save compresses, so after it has started. */
function duringCompression(change: () => void) {
  const { btoa } = window
  // Encoding is the last step before the save checks whether it may commit.
  vi.spyOn(window, 'btoa').mockImplementationOnce((data) => {
    change()
    return btoa.call(window, data)
  })
}

it.each([
  ['active', 'the player confirms', 1],
  ['active', 'it is being saved', 1],
  ['inactive', 'the player confirms', 2],
  ['inactive', 'it is being saved', 2],
] as const)(
  'disables Restore for the %s slot while Live Import manages it, and refuses one if that starts while %s',
  {
    timeout: 30000,
  },
  async (_state, when, slot) => {
    stubLiveImport({ enabled: false })
    await linkUploadedSlot(slot)
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const turnOn = () => localStorage.setItem('zzzLiveImportEnabled', 'true')
    const confirm = vi.spyOn(window, 'confirm').mockImplementation(() => {
      if (when === 'the player confirms') turnOn()
      else duringCompression(turnOn)
      return true
    })
    settings()
    const reason =
      'Live Import manages this inventory. Turn it off to restore the copy.'
    expect(card(slot).queryByText(reason)).toBeNull()
    const before = content(slot)
    const copy = localStorage.getItem(`zzz_extraDatabaseCopy_${slot}`)
    fireEvent.click(button(slot, 'Restore'))
    await waitFor(() => expect(alert).toHaveBeenCalled(), slowWait)
    expect(alert.mock.calls).toEqual([[text.liveImport]])
    expect(content(slot)).toEqual(before)
    expect(localStorage.getItem(`zzz_extraDatabaseCopy_${slot}`)).toBe(copy)
    expect(savedSlot(slot).liveImport.accountId).toBe('europe:1')

    otherTabEvent('zzzLiveImportEnabled')
    expect(button(slot, 'Restore').disabled).toBe(true)
    expect(card(slot).getByText(reason)).toBeTruthy()
    expect(button(slot, 'Delete copy').disabled).toBe(false)
    expect(confirm).toHaveBeenCalledOnce()
  }
)

it('says that a restore unlinks the slot, and does so', {
  timeout: 30000,
}, async () => {
  stubLiveImport({ enabled: false })
  await linkUploadedSlot(1)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  settings()
  await restore(1)
  expect(confirm.mock.calls).toEqual([
    [
      'Replace everything in "Uploaded" with the saved copy? What you have now becomes the new copy, so you can undo this. The copy has no account link, so the slot will no longer be linked to europe:1.',
    ],
  ])
  expect(savedSlot(1).liveImport.accountId).toBeUndefined()
  expect(screen.queryByText('Unlink')).toBeNull()
  // The new copy has no link either.
  await restore(1, 'Uploaded')
  expect(savedSlot(1).liveImport.accountId).toBeUndefined()
})

const otherTabChanges = [
  ['before it compresses', 'before'],
  ['before it compresses', 'after'],
  ['while it compresses', 'after'],
] as const

it.each(otherTabChanges)(
  'refuses a restore if another tab changes the slot %s, when the page hears of it %s the save notices',
  {
    timeout: 30000,
  },
  async (start, when) => {
    await fillSlot(1)
    settings()
    await upload(1)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const change = () => {
      savedSlot(1).dbMeta.set({ name: 'Other tab' })
      changeRevision(when === 'before')
    }
    if (start === 'while it compresses') duringCompression(change)
    fireEvent.click(button(1, 'Restore'))
    if (start === 'before it compresses') change()
    await waitFor(() => expect(alert).toHaveBeenCalled(), slowWait)
    expect(alert.mock.calls).toEqual([[text.changed]])
    expect(savedSlot(1).dbMeta.get().name).toBe('Other tab')
    expect(savedSlot(1).discs.size).toBe(1)
    expect(card(1).getByDisplayValue('Other tab')).toBeTruthy()
    await restore(1)
    expect(savedSlot(1).discs.size).toBe(3)
  }
)

it.each(['Restore', 'Delete copy'])(
  '%s leaves a copy alone that the card did not show yet',
  {
    timeout: 30000,
  },
  async (label) => {
    await fillSlot(1)
    settings()
    await upload(1)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const key = 'zzz_extraDatabaseCopy_1'
    const [header, content] = localStorage.getItem(key)!.split('\n')
    const other = JSON.stringify({ ...JSON.parse(header), numDiscs: 42 })
    localStorage.setItem(key, `${other}\n${content}`)
    const stored = { ...localStorage }
    fireEvent.click(button(1, label))
    await waitFor(() => expect(alert).toHaveBeenCalled(), slowWait)
    expect(alert.mock.calls).toEqual([[text.changed]])
    expect({ ...localStorage }).toEqual(stored)
    expect(copyText(1)).toContain('Discs: 42')
  }
)

it('shows a copy that another tab saves or deletes', async () => {
  settings()
  const key = 'zzz_extraDatabaseCopy_2'
  const summary = { date: 1000, numChar: 1, numDiscs: 2, numWengines: 3 }
  localStorage.setItem(key, `${JSON.stringify(summary)}\n`)
  otherTabEvent(key)
  expect(copyText(2)).toContain('Agents: 1 · Discs: 2 · W-Engines: 3')
  localStorage.removeItem(key)
  otherTabEvent(key)
  expect(copyText(2)).toBeUndefined()
})

const storageSize = () =>
  Object.entries(localStorage).reduce(
    (sum, [key, value]) => sum + key.length + value.length,
    0
  )

/** Makes the browser storage throw when it would grow by more than this. */
function limitStorage(free: number) {
  const limit = storageSize() + free
  const { setItem } = Storage.prototype
  return vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
    this: Storage,
    key,
    value
  ) {
    const added = value.length - (this.getItem(key)?.length ?? -key.length)
    if (storageSize() + added > limit)
      throw new DOMException('Storage full', 'QuotaExceededError')
    setItem.call(this, key, value)
  })
}

/** Makes writes of this entry throw. */
function rejectWrites(rejected: string) {
  const { setItem } = Storage.prototype
  return vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
    this: Storage,
    key,
    value
  ) {
    if (key === rejected)
      throw new DOMException('Storage full', 'QuotaExceededError')
    setItem.call(this, key, value)
  })
}

const withoutCopy = (name: string) =>
  `Could not save a copy of "${name}" first, so nothing was changed. Continue without a copy? You can't undo that, and it deletes any older copy of this database.`

it.each([
  ['active', 1],
  ['inactive', 2],
] as const)(
  'uploads to the %s slot without a copy only after the player agrees',
  {
    timeout: 30000,
  },
  async (_state, slot) => {
    await fillSlot(slot)
    settings()
    await upload(slot)
    const name = card(slot).getByDisplayValue('Uploaded')
    fireEvent.change(name, { target: { value: 'Second' } })
    fireEvent.blur(name)
    await waitFor(() =>
      expect(savedSlot(slot).dbMeta.get().name).toBe('Second')
    )
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const confirmUpload = await openUpload(slot)
    const stored = { ...localStorage }
    rejectWrites(`zzz_extraDatabaseCopy_${slot}`)
    fireEvent.click(confirmUpload)
    await waitFor(() => expect(confirm).toHaveBeenCalled(), slowWait)
    expect(confirm.mock.calls).toEqual([[withoutCopy('Second')]])
    expect({ ...localStorage }).toEqual(stored)
    // The file is still loaded.
    await waitFor(() => expect(confirmUpload.disabled).toBe(false))
    expect(screen.getByText('import.json')).toBeTruthy()

    confirm.mockReturnValue(true)
    fireEvent.click(confirmUpload)
    await waitFor(
      () => expect(savedSlot(slot).dbMeta.get().name).toBe('Uploaded'),
      slowWait
    )
    await waitFor(() => expect(copyText(slot)).toBeUndefined())
    expect(alert).not.toHaveBeenCalled()
  }
)

it('restores without a new copy only after the player agrees', {
  timeout: 30000,
}, async () => {
  await fillSlot(1)
  const before = content(1)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  settings()
  await upload(1)
  const stored = { ...localStorage }
  rejectWrites('zzz_extraDatabaseCopy_1')
  confirm.mockReturnValueOnce(true).mockReturnValueOnce(false)
  fireEvent.click(button(1, 'Restore'))
  await waitFor(() => expect(confirm).toHaveBeenCalledTimes(2), slowWait)
  expect(confirm).toHaveBeenLastCalledWith(withoutCopy('Uploaded'))
  await waitFor(() => expect(button(1, 'Restore').disabled).toBe(false))
  expect({ ...localStorage }).toEqual(stored)

  fireEvent.click(button(1, 'Restore'))
  await waitFor(() => expect(content(1)).toEqual(before), slowWait)
  await waitFor(() => expect(copyText(1)).toBeUndefined())
})

it('offers to continue without a copy if only both together do not fit', {
  timeout: 30000,
}, async () => {
  await fillSlot(2)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  settings()
  const confirmUpload = await openUpload(2)
  const stored = { ...localStorage }
  // The upload is larger than what it replaces, but smaller than with a copy.
  const limit = limitStorage(200)
  fireEvent.click(confirmUpload)
  await waitFor(() => expect(confirm).toHaveBeenCalledOnce(), slowWait)
  expect(confirm).toHaveBeenCalledWith(withoutCopy('Mine'))
  await waitFor(
    () => expect(savedSlot(2).dbMeta.get().name).toBe('Uploaded'),
    slowWait
  )
  limit.mockRestore()
  expect(Object.keys(localStorage)).toEqual(
    expect.arrayContaining(Object.keys(stored))
  )
  expect(copyText(2)).toBeUndefined()
})

/** Everything stored, except for how the order of the records is saved. */
function storedExceptOrder() {
  const { zzz_recordOrder, ...stored } = { ...localStorage }
  return stored
}
/**
 * Everything stored, with the records of the slot in the order of a reload. How
 * that order is saved can change, since records that are put back end up last.
 */
const storedInOrder = (slot: Slot) => ({
  ...storedExceptOrder(),
  content: content(slot),
})

it('offers to upload to the active slot without a copy if there is no room for one', {
  timeout: 30000,
}, async () => {
  addDiscs(savedSlot(1), 300)
  await savedSlot(1).toExtraLocalDB()
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  settings()
  const confirmUpload = await openUpload(1, (db) => addDiscs(db, 290))
  const stored = storedExceptOrder()
  // Not even enough for the order of the records that are put back.
  limitStorage(4000)
  fireEvent.click(confirmUpload)
  await waitFor(
    () => expect(alert.mock.calls.concat(confirm.mock.calls)).toHaveLength(1),
    slowWait
  )
  expect(alert).not.toHaveBeenCalled()
  expect(confirm.mock.calls).toEqual([[withoutCopy('Database 1')]])
  expect(storedExceptOrder()).toEqual(stored)

  await waitFor(() => expect(confirmUpload.disabled).toBe(false))
  confirm.mockReturnValue(true)
  fireEvent.click(confirmUpload)
  await waitFor(() => expect(savedSlot(1).discs.size).toBe(290), slowWait)
  expect(copyText(1)).toBeUndefined()
  expect(alert).not.toHaveBeenCalled()
})

it.each([
  ['the copy is not the cause', 'zzz_extraDatabase_1'],
  ['the gear does not fit', 'zzz_disc_1'],
])(
  'does not offer to continue without a copy if %s',
  {
    timeout: 30000,
  },
  async (_cause, key) => {
    await fillSlot(1)
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    settings()
    await upload(1)
    const stored = { ...localStorage }
    rejectWrites(key)
    fireEvent.click(button(1, 'Restore'))
    await waitFor(() => expect(alert).toHaveBeenCalled(), slowWait)
    expect(alert.mock.calls).toEqual([[text.notSaved]])
    expect(confirm).toHaveBeenCalledOnce()
    expect({ ...localStorage }).toEqual(stored)
  }
)

it('keeps the copy when something is uploaded or restored to an empty slot', {
  timeout: 30000,
}, async () => {
  await fillSlot(1)
  const before = content(1)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  settings()
  await deleteSlot(1)
  const copy = localStorage.getItem('zzz_extraDatabaseCopy_1')
  await restore(1)
  expect(confirm).toHaveBeenLastCalledWith(
    'Restore the saved copy to "Database 1"? The copy is kept.'
  )
  expect(content(1)).toEqual(before)
  expect(localStorage.getItem('zzz_extraDatabaseCopy_1')).toBe(copy)

  await deleteSlot(1)
  const second = localStorage.getItem('zzz_extraDatabaseCopy_1')
  await upload(1)
  expect(localStorage.getItem('zzz_extraDatabaseCopy_1')).toBe(second)
  await restore(1)
  expect(content(1)).toEqual(before)
})

it.each(['Upload', 'Delete'])(
  'keeps the copy of a deleted database when the player opens Optimize before %s',
  {
    timeout: 30000,
  },
  async (label) => {
    await fillSlot(1)
    const before = content(1)
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    let view = settings()
    await deleteSlot(1)
    view.unmount()
    const copy = localStorage.getItem('zzz_extraDatabaseCopy_1')

    const slot = savedSlot(1)
    slot.chars.getOrCreate('Anby')
    slot.dbMeta.set({ optCharKey: 'Anby' })
    const optimize = await renderOptimize(slot)
    optimize.unmount()
    // The page needs an Agent, a squad and search settings.
    const opened = savedSlot(1)
    for (const records of [opened.chars, opened.teams, opened.optConfigs])
      expect(records.size).toBe(1)

    view = settings()
    if (label === 'Upload') await upload(1)
    else {
      await deleteSlot(1)
      expect(confirm).toHaveBeenLastCalledWith(
        'Are you sure you want to delete "Database 1"? It only has default entries, so no new copy is saved. A copy on this card stays as it is.'
      )
      await waitFor(() => expect(savedSlot(1).chars.size).toBe(0), slowWait)
    }
    expect(localStorage.getItem('zzz_extraDatabaseCopy_1')).toBe(copy)
    await restore(1)
    expect(content(1)).toEqual(before)
  }
)

it.each([
  ['is damaged', () => 'damaged'],
  ['is incomplete', (copy: string) => copy.slice(0, copy.indexOf('\n') + 60)],
  [
    'is from a newer version',
    (copy: string) => {
      const [header, content] = copy.split('\n')
      const data = JSON.parse(unzipFromB64Gzip(content))
      return `${header}\n${compressToB64Gzip({ ...data, dbVersion: 99 })}`
    },
  ],
  [
    'has gear that this version does not know',
    (copy: string) => {
      const [header, content] = copy.split('\n')
      const data = JSON.parse(unzipFromB64Gzip(content))
      data.discs[0].setKey = 'NewSet'
      return `${header}\n${compressToB64Gzip(data)}`
    },
  ],
])(
  'changes nothing and says so if the copy %s',
  {
    timeout: 30000,
  },
  async (_problem, change) => {
    await fillSlot(1)
    const view = settings()
    await upload(1)
    view.unmount()
    const key = 'zzz_extraDatabaseCopy_1'
    localStorage.setItem(key, change(localStorage.getItem(key)!))
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    settings()
    const stored = { ...localStorage }
    fireEvent.click(button(1, 'Restore'))
    await waitFor(() => expect(alert).toHaveBeenCalled(), slowWait)
    expect(alert.mock.calls).toEqual([[text.unreadable]])
    expect({ ...localStorage }).toEqual(stored)
    await waitFor(() => expect(button(1, 'Delete copy').disabled).toBe(false))
    fireEvent.click(button(1, 'Delete copy'))
    expect(copyText(1)).toBeUndefined()
    expect(localStorage.getItem(key)).toBeNull()
    expect(savedSlot(1).discs.size).toBe(1)
  }
)

it.each([
  ['active', 1],
  ['inactive', 2],
] as const)(
  'undoes deleting the %s database with Restore after a reload',
  {
    timeout: 30000,
  },
  async (_state, slot) => {
    await fillSlot(slot)
    const before = content(slot)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.spyOn(Date, 'now').mockReturnValue(savedAt.getTime())
    const view = settings()
    await deleteSlot(slot)
    const shown = `Saved copy · ${savedAt.toLocaleString()}From before the last upload, restore or delete.Agents: 2 · Discs: 3 · W-Engines: 1`
    expect(copyText(slot)).toContain(shown.replace(/\s+/g, ' '))
    view.unmount()

    settings()
    expect(isUntouched(savedSlot(slot))).toBe(true)
    expect(button(slot, 'Delete').disabled).toBe(true)
    expect(copyText(slot)).toContain(shown.replace(/\s+/g, ' '))
    await restore(slot)
    expect(content(slot)).toEqual(before)
    expect(card(slot).getByDisplayValue('Mine')).toBeTruthy()
  }
)

/** Every entry of the browser storage, with the slots unpacked. */
const storedEntries = () =>
  Object.fromEntries(
    Object.entries({ ...localStorage }).map(([key, value]) => {
      const slot = /^zzz_extraDatabase_(\d)$/.exec(key)
      return [key, slot ? ZzzDatabase.loadBackup(Number(slot[1])) : value]
    })
  )

it.each([
  ['active', 1],
  ['inactive', 2],
] as const)(
  'leaves only the copy of a deleted %s database that Live Import manages, and nothing after Delete copy',
  {
    timeout: 30000,
  },
  async (_state, slot) => {
    stubLiveImport({ enabled: true })
    await fillSlot(slot)
    await linkSlot(slot)
    localStorage.setItem(`zzzLiveImportBackup_${slot}`, '"original"')
    const other = slot === 1 ? 2 : 1
    localStorage.setItem(`zzzLiveImportBackup_${other}`, '"other"')
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    settings()
    expect(card(slot).getByText('Linked to europe:1')).toBeTruthy()
    await deleteSlot(slot)
    expect(alert).not.toHaveBeenCalled()
    expect(card(slot).queryByText('Linked to europe:1')).toBeNull()
    expect(savedSlot(slot).liveImport.accountId).toBeUndefined()
    expect(localStorage.getItem(`zzzLiveImportBackup_${slot}`)).toBeNull()
    expect(localStorage.getItem(`zzzLiveImportBackup_${other}`)).toBe('"other"')
    expect(copyText(slot)).toContain('Agents: 2 · Discs: 3 · W-Engines: 1')

    fireEvent.click(button(slot, 'Delete copy'))
    // The card doesn't always change within the click.
    await waitFor(() => expect(copyText(slot)).toBeUndefined(), slowWait)
    const stored = storedEntries()
    // Everything else is named here, so that nothing new goes unnoticed.
    const active = [
      'zzz_dbIndex',
      'zzz_dbMeta',
      'zzz_db_ver',
      'zzz_display_character',
      'zzz_display_disc',
      'zzz_display_wengine',
    ]
    expect(Object.keys(stored).sort()).toEqual(
      [
        ...active,
        'zzzLiveImportEnabled',
        'zzz_databaseRevision',
        `zzz_extraDatabase_${slot}`,
        `zzz_extraDatabaseSummary_${slot}`,
        `zzz_slotAccount_${slot}`,
        `zzzLiveImportBackup_${other}`,
      ].sort()
    )
    expect(Object.keys(ZzzDatabase.loadBackup(slot)).sort()).toEqual(active)
    expect(JSON.stringify(stored)).not.toMatch(
      /Anby|Billy|FangedMetal|SwingJazz|SteamOven|My note|Mine|europe:1|original/
    )
  }
)

const deleteQuestion = (name: string) =>
  `Are you sure you want to delete "${name}"? What it holds now becomes the saved copy on this card and replaces any older one. You can restore it until you remove it with "Delete copy".`

it.each([
  ['active', 1],
  ['inactive', 2],
] as const)(
  'replaces the copy from an upload when the %s database is deleted, and says so before',
  {
    timeout: 30000,
  },
  async (_state, slot) => {
    await fillSlot(slot)
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    settings()
    await upload(slot)
    const uploaded = content(slot)
    const stored = { ...localStorage }
    fireEvent.click(button(slot, 'Delete'))
    expect(confirm.mock.calls).toEqual([[deleteQuestion('Uploaded')]])
    expect({ ...localStorage }).toEqual(stored)

    confirm.mockReturnValue(true)
    await deleteSlot(slot)
    // Without the gear that the file didn't have.
    expect(copyText(slot)).toContain('Agents: 2 · Discs: 1 · W-Engines: 1')
    await restore(slot, 'Uploaded')
    expect(content(slot)).toEqual(uploaded)
  }
)

const deleteWithoutCopy = (name: string) =>
  `Could not save a copy of "${name}" first, so nothing was deleted. Delete it without a copy? You can't undo that, and it also deletes any older copy of this database.`

it.each([
  ['active', 1],
  ['inactive', 2],
] as const)(
  'deletes the %s database without a copy only after the player agrees',
  {
    timeout: 30000,
  },
  async (_state, slot) => {
    await fillSlot(slot)
    const view = settings()
    await upload(slot)
    view.unmount()
    localStorage.setItem(`zzzLiveImportBackup_${slot}`, '"original"')
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const confirm = vi.spyOn(window, 'confirm')
    settings()
    const stored = storedInOrder(slot)
    rejectWrites(`zzz_extraDatabaseCopy_${slot}`)
    confirm.mockReturnValueOnce(true).mockReturnValueOnce(false)
    fireEvent.click(button(slot, 'Delete'))
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(2), slowWait)
    expect(confirm).toHaveBeenLastCalledWith(deleteWithoutCopy('Uploaded'))
    await waitFor(() => expect(button(slot, 'Delete').disabled).toBe(false))
    expect(storedInOrder(slot)).toEqual(stored)
    expect(card(slot).getByDisplayValue('Uploaded')).toBeTruthy()

    confirm.mockReturnValue(true)
    await deleteSlot(slot)
    expect(isUntouched(savedSlot(slot))).toBe(true)
    expect(copyText(slot)).toBeUndefined()
    expect(JSON.stringify(storedEntries())).not.toMatch(
      /Anby|Billy|SteamOven|Uploaded|original|extraDatabaseCopy/
    )
    expect(alert).not.toHaveBeenCalled()
  }
)

it('offers to delete the active database without a copy if there is no room for one', {
  timeout: 30000,
}, async () => {
  // Small enough that the copy needs more room than the delete frees.
  const db = savedSlot(1)
  db.chars.getOrCreate('Anby')
  db.charMeta.set('Billy', { description: 'Second' })
  db.charMeta.set('Anby', { description: 'First' })
  await db.toExtraLocalDB()
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(true)
  confirm.mockReturnValueOnce(false)
  settings()
  const stored = storedExceptOrder()
  limitStorage(30)
  fireEvent.click(button(1, 'Delete'))
  await waitFor(() => expect(confirm).toHaveBeenCalledTimes(2), slowWait)
  expect(alert).not.toHaveBeenCalled()
  expect(confirm).toHaveBeenLastCalledWith(deleteWithoutCopy('Database 1'))
  await waitFor(() => expect(button(1, 'Delete').disabled).toBe(false))
  expect(storedExceptOrder()).toEqual(stored)

  confirm.mockReturnValue(true)
  fireEvent.click(button(1, 'Delete'))
  await waitFor(() => expect(isUntouched(savedSlot(1))).toBe(true), slowWait)
  expect(copyText(1)).toBeUndefined()
  expect(alert).not.toHaveBeenCalled()
})

it.each([
  ['active', 1],
  ['inactive', 2],
] as const)(
  'changes nothing if deleting the %s database cannot be saved',
  {
    timeout: 30000,
  },
  async (_state, slot) => {
    await fillSlot(slot)
    const view = settings()
    await upload(slot)
    view.unmount()
    await linkSlot(slot)
    localStorage.setItem(`zzzLiveImportBackup_${slot}`, '"original"')
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    settings()
    const stored = storedInOrder(slot)
    const before = content(slot)
    const writes = rejectWrites(`zzz_extraDatabase_${slot}`)
    fireEvent.click(button(slot, 'Delete'))
    await waitFor(() => expect(alert).toHaveBeenCalled(), slowWait)
    expect(alert.mock.calls).toEqual([[text.notSaved]])
    expect(confirm).toHaveBeenCalledOnce()
    expect(storedInOrder(slot)).toEqual(stored)
    expect(card(slot).getByDisplayValue('Uploaded')).toBeTruthy()
    expect(card(slot).getByText('Linked to europe:1')).toBeTruthy()

    // The failure left nothing behind that a retry would trip over.
    writes.mockRestore()
    await deleteSlot(slot)
    await restore(slot, 'Uploaded')
    expect(content(slot)).toEqual(before)
  }
)

it('replaces an inactive database with a copy although the browser storage is almost full', {
  timeout: 30000,
}, async () => {
  await fillSlot(2)
  const db = savedSlot(2)
  addDiscs(db, 300)
  await db.toExtraLocalDB()
  const before = content(2)
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  settings()
  // Only enough for one large and one small inventory, whichever is the copy.
  limitStorage(2500)
  await upload(2)
  const uploaded = content(2)
  await restore(2)
  expect(content(2)).toEqual(before)
  await restore(2, 'Uploaded')
  expect(content(2)).toEqual(uploaded)
  expect(copyText(2)).toContain('Discs: 303')
  // Only the two restores asked anything.
  expect(confirm).toHaveBeenCalledTimes(2)
  expect(alert).not.toHaveBeenCalled()
})

it('deletes a database with a copy although the browser storage is full', {
  timeout: 30000,
}, async () => {
  await fillSlot(2)
  const db = savedSlot(2)
  addDiscs(db, 300)
  await db.toExtraLocalDB()
  const before = content(2)
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  settings()
  // Only enough for the copy in place of the database, not for both.
  expect(localStorage.getItem('zzz_extraDatabase_2')!.length).toBeGreaterThan(
    3000
  )
  const limit = limitStorage(1500)
  await deleteSlot(2)
  limit.mockRestore()
  expect(confirm.mock.calls).toEqual([[deleteQuestion('Mine')]])
  expect(alert).not.toHaveBeenCalled()
  await restore(2)
  expect(content(2)).toEqual(before)
})

function rename(slot: Slot, from: string, to: string) {
  const name = card(slot).getByDisplayValue(from)
  fireEvent.change(name, { target: { value: to } })
  fireEvent.blur(name)
}

it.each(['Delete', 'Restore'])(
  '%s waits for a new name of an inactive database that is still being saved',
  {
    timeout: 30000,
  },
  async (label) => {
    await fillSlot(2)
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    settings()
    await upload(2)
    // Leaving the text box and the click on the button are one action.
    rename(2, 'Uploaded', 'Renamed')
    fireEvent.click(button(2, label))
    await waitFor(
      () =>
        expect(savedSlot(2).dbMeta.get().name).toBe(
          label === 'Delete' ? 'Database 2' : 'Mine'
        ),
      slowWait
    )
    await waitFor(() => expect(button(2, 'Restore').disabled).toBe(false))
    expect(confirm.mock.calls[0][0]).toContain('"Renamed"')
    expect(alert).not.toHaveBeenCalled()
    await restore(2, 'Renamed')
    expect(savedSlot(2).discs.size).toBe(1)
  }
)

it('deletes a database while a new name of another one is still being saved', {
  timeout: 30000,
}, async () => {
  await fillSlot(1)
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  settings()
  rename(2, 'Database 2', 'Renamed')
  fireEvent.click(button(1, 'Delete'))
  await waitFor(() => expect(button(1, 'Restore').disabled).toBe(false))
  expect(alert).not.toHaveBeenCalled()
  expect(isUntouched(savedSlot(1))).toBe(true)
  expect(savedSlot(2).dbMeta.get().name).toBe('Renamed')
})

it('deletes nothing if the edit before it could not be saved', {
  timeout: 30000,
}, async () => {
  await fillSlot(2)
  const before = content(2)
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  settings()
  const writes = rejectWrites('zzz_extraDatabase_2')
  rename(2, 'Mine', 'Renamed')
  fireEvent.click(button(2, 'Delete'))
  await waitFor(() => expect(button(2, 'Delete').disabled).toBe(false))
  expect(alert.mock.calls).toEqual([[text.notSaved]])
  expect(content(2)).toEqual(before)
  expect(copyText(2)).toBeUndefined()
  expect(card(2).getByDisplayValue('Mine')).toBeTruthy()

  writes.mockRestore()
  await deleteSlot(2)
  await restore(2)
  expect(content(2)).toEqual(before)
  expect(alert).toHaveBeenCalledOnce()
})

it.each([
  ['active', 1],
  ['inactive', 2],
] as const)(
  'deletes the %s database only once, and takes no edits until that is saved',
  {
    timeout: 30000,
  },
  async (_state, slot) => {
    stubLiveImport({ enabled: false })
    await fillSlot(slot)
    await linkSlot(slot)
    const before = content(slot)
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    settings()
    const deletes = button(slot, 'Delete')
    fireEvent.click(deletes)
    fireEvent.click(deletes)
    for (const control of [
      card(slot).getByDisplayValue<HTMLInputElement>('Mine'),
      button(slot, 'Delete'),
      button(slot, 'Unlink'),
      button(2, 'Swap'),
    ])
      expect(control.disabled).toBe(true)
    for (const other of [1, 2] as const)
      expect(
        card(other)
          .getByText('Upload')
          .closest('[role=button]')!
          .getAttribute('aria-disabled')
      ).toBe('true')
    await waitFor(
      () =>
        expect(card(slot).getByDisplayValue(`Database ${slot}`)).toBeTruthy(),
      slowWait
    )
    fireEvent.click(button(slot, 'Delete'))
    expect(confirm).toHaveBeenCalledOnce()
    expect(alert).not.toHaveBeenCalled()
    const name = card(slot).getByDisplayValue<HTMLInputElement>(
      `Database ${slot}`
    )
    expect(name.disabled).toBe(false)
    await restore(slot)
    expect(content(slot)).toEqual(before)
  }
)

const deleteChanged =
  'Your saved databases changed in the meantime, so nothing was deleted. Check this database, then try again.'

/** What another tab does to the slot. */
async function editInOtherTab(slot: Slot) {
  const db = savedSlot(slot)
  db.discs.new({ ...disc, slotKey: '3', mainStatKey: 'def' })
  db.dbMeta.set({ name: 'Other tab' })
  await db.toExtraLocalDB()
}

it.each(
  ([1, 2] as const).flatMap((slot) =>
    otherTabChanges.map(
      ([start, when]) =>
        [slot === 1 ? 'active' : 'inactive', start, when, slot] as const
    )
  )
)(
  'refuses to delete the %s database if another tab changes it %s, when the page hears of it %s the save notices',
  {
    timeout: 30000,
  },
  async (_state, start, when, slot) => {
    await fillSlot(slot)
    const original = { ...localStorage }
    await editInOtherTab(slot)
    const changed = { ...localStorage }
    localStorage.clear()
    for (const [key, value] of Object.entries(original))
      localStorage.setItem(key, value)

    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    settings()
    const change = () => {
      for (const [key, value] of Object.entries(changed))
        localStorage.setItem(key, value)
      changeRevision(when === 'before')
    }
    if (start === 'while it compresses') duringCompression(change)
    fireEvent.click(button(slot, 'Delete'))
    if (start === 'before it compresses') change()
    await waitFor(() => expect(alert).toHaveBeenCalled(), slowWait)
    expect(alert.mock.calls).toEqual([[deleteChanged]])
    expect(savedSlot(slot).discs.size).toBe(4)
    expect(card(slot).getByDisplayValue('Other tab')).toBeTruthy()
    expect(copyText(slot)).toBeUndefined()

    await deleteSlot(slot)
    expect(copyText(slot)).toContain('Discs: 4')
    await restore(slot, 'Other tab')
    expect(savedSlot(slot).discs.size).toBe(4)
    expect(alert).toHaveBeenCalledOnce()
  }
)

it('deletes nothing in a tab that has not heard of a change by another tab yet', {
  timeout: 30000,
}, async () => {
  await fillSlot(1)
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  settings()
  await editInOtherTab(1)
  changeRevision(false)
  fireEvent.click(button(1, 'Delete'))
  await waitFor(() => expect(alert).toHaveBeenCalled(), slowWait)
  expect(alert.mock.calls).toEqual([[deleteChanged]])
  expect(savedSlot(1).discs.size).toBe(4)
  expect(card(1).getByDisplayValue('Other tab')).toBeTruthy()
})
