import {
  DBLocalStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import {
  compressToB64Gzip,
  unzipFromB64Gzip,
} from '@genshin-optimizer/common/util'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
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

/** Replaces the slot with a file that has only one new disc. */
async function upload(slot: Slot) {
  fireEvent.click(await openUpload(slot))
  await waitFor(() => expect(savedSlot(slot).discs.size).toBe(1), slowWait)
  await waitFor(
    () => expect(screen.queryByText('Update Database')).toBeNull(),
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
  if (slot === 1) localStorage.setItem('zzz_liveImport', linked(1))
  else {
    const db = savedSlot(2)
    db.storage.setString('zzz_liveImport', linked(2))
    await new ZzzDatabase(2, db.storage).toExtraLocalDB()
  }
}

it.each([
  ['active', 1],
  ['inactive', 2],
] as const)(
  'disables Restore for the %s slot while Live Import manages it, and refuses one confirmed just before',
  {
    timeout: 30000,
  },
  async (_state, slot) => {
    stubLiveImport({ enabled: false })
    await linkUploadedSlot(slot)
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const confirm = vi.spyOn(window, 'confirm').mockImplementation(() => {
      localStorage.setItem('zzzLiveImportEnabled', 'true')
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

it.each(['before', 'after'])(
  'refuses a restore if another tab changes the slot, when the page hears of it %s the save notices',
  {
    timeout: 30000,
  },
  async (when) => {
    await fillSlot(1)
    settings()
    await upload(1)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    fireEvent.click(button(1, 'Restore'))
    savedSlot(1).dbMeta.set({ name: 'Other tab' })
    changeRevision(when === 'before')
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

/** Makes the browser storage throw when it would hold more than this. */
function limitStorage(limit: number) {
  const size = () =>
    Object.entries(localStorage).reduce(
      (sum, [key, value]) => sum + key.length + value.length,
      0
    )
  const { setItem } = Storage.prototype
  return vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
    this: Storage,
    key,
    value
  ) {
    const added = value.length - (this.getItem(key)?.length ?? -key.length)
    if (size() + added > limit)
      throw new DOMException('Storage full', 'QuotaExceededError')
    setItem.call(this, key, value)
  })
}
const storageSize = () =>
  Object.entries(localStorage).reduce(
    (sum, [key, value]) => sum + key.length + value.length,
    0
  )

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
  const limit = limitStorage(storageSize() + 200)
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

it('keeps the copy while the slot is empty, and restores it from there', {
  timeout: 30000,
}, async () => {
  await fillSlot(1)
  const before = content(1)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  const view = settings()
  await upload(1)
  view.unmount()
  savedSlot(1).clear()
  const copy = localStorage.getItem('zzz_extraDatabaseCopy_1')
  settings()
  await upload(1)
  expect(localStorage.getItem('zzz_extraDatabaseCopy_1')).toBe(copy)
  savedSlot(1).clear()
  changeRevision()
  expect(button(1, 'Delete').disabled).toBe(true)
  await restore(1)
  expect(confirm).toHaveBeenLastCalledWith(
    'Restore the saved copy to "Database 1"? The copy is kept.'
  )
  expect(content(1)).toEqual(before)
  expect(localStorage.getItem('zzz_extraDatabaseCopy_1')).toBe(copy)
})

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
