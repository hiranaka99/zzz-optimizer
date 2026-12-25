import {
  DBLocalStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import { LocalStorageUsageCard } from '@genshin-optimizer/common/react-util'
import { importZOOD, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import {
  changeRevision,
  disc,
  i18n,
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

function renderStorageUsage() {
  render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <LocalStorageUsageCard />
      </ThemeProvider>
    </I18nextProvider>
  )
}

it('reports only Zenless databases in the storage breakdown and total', async () => {
  localStorage.setItem('zzz_dbMeta', 'x'.repeat(524288))
  localStorage.setItem('zzz_extraDatabase_1', 'x'.repeat(262144))
  localStorage.setItem('dbMeta', 'x'.repeat(524288))
  localStorage.setItem('extraDatabase_1', 'x'.repeat(262144))
  renderStorageUsage()

  expect(await screen.findByText('Active ZO Database')).toBeTruthy()
  expect(screen.getAllByText(/^ZO Database [1-4]$/)).toHaveLength(4)
  expect(screen.queryByText(/GO Database|Genshin Optimizer/)).toBeNull()
  expect(screen.getByText('0.75MB')).toBeTruthy()
  expect(screen.getByText('15.00%')).toBeTruthy()
})

it('measures UTF-8 storage after render without allocating blobs or encoded copies', async () => {
  // 16 bytes, including replacement characters for two unmatched surrogates.
  localStorage.setItem('zzz_dbMeta', 'aé猫🎵\udc00\ud800'.repeat(65536))
  const encode = vi.spyOn(TextEncoder.prototype, 'encode')
  const blob = vi.fn(Blob)
  vi.stubGlobal('Blob', blob)
  const reads = vi.spyOn(Storage.prototype, 'getItem')
  renderStorageUsage()
  expect(reads).not.toHaveBeenCalledWith('zzz_dbMeta')
  expect(await screen.findByText('1.00MB')).toBeTruthy()
  expect(blob).not.toHaveBeenCalled()
  expect(encode.mock.calls.length).toBe(0)
})

it('confirms an upload without rewriting unchanged equipment or repeating its backup', {
  timeout: 30000,
}, async () => {
  const storage = new DBLocalStorage(localStorage)
  const db = new ZzzDatabase(1, storage)
  const id = db.discs.new({
    setKey: 'FangedMetal',
    rarity: 'S',
    level: 0,
    slotKey: '1',
    mainStatKey: 'hp',
    substats: [],
    location: 'Anby',
    lock: false,
    trash: false,
  })
  const view = settings()
  fireEvent.click(screen.getAllByText('Upload')[0])
  fireEvent.change(await screen.findByRole('textbox'), {
    target: {
      value: JSON.stringify({
        ...db.exportZOOD(),
        dbMeta: { name: 'Updated slot' },
      }),
    },
  })
  const button = screen.getByText('Update Database').closest('button')!
  const writes = vi.spyOn(Storage.prototype, 'setItem')
  const removals = vi.spyOn(Storage.prototype, 'removeItem')
  const reads = vi.spyOn(Storage.prototype, 'getItem')
  // Click in the same task that enables the button. React's passive effects for
  // that render are still pending then, and must not cancel the upload.
  let writtenByClick: string[] = []
  await waitFor(() => {
    expect(button.disabled).toBe(false)
    fireEvent.click(button)
    writtenByClick = writes.mock.calls.map(([key]) => key)
  }, slowWait)
  expect(writtenByClick).not.toContain('zzz_extraDatabase_1')
  await waitFor(
    () => expect(storage.get('zzz_dbMeta').name).toBe('Updated slot'),
    slowWait
  )
  window.dispatchEvent(new Event('pagehide'))
  view.unmount()
  expect(reads).not.toHaveBeenCalledWith('zzz_extraDatabase_1')
  expect(removals).not.toHaveBeenCalledWith(id)
  expect(writes).not.toHaveBeenCalledWith(id, expect.anything())
  expect(
    writes.mock.calls.filter(([key]) => key === 'zzz_extraDatabase_1')
  ).toHaveLength(1)
  const live = new ZzzDatabase(1, storage)
  expect(live.dbMeta.get().name).toBe('Updated slot')
  const backup = new ZzzDatabase(
    1,
    new SandboxStorage(ZzzDatabase.loadBackup(1))
  )
  expect(backup.exportZOOD()).toEqual(live.exportZOOD())
})

it('previews large file uploads without placing the file in the paste box', async () => {
  settings()
  fireEvent.click(screen.getAllByText('Upload')[0])
  await screen.findByRole('textbox')
  const file = new File(
    [
      JSON.stringify({
        format: 'ZOD',
        source: 'File preview',
        padding: 'x'.repeat(2_100_000),
      }),
    ],
    'large.json'
  )
  fireEvent.change(document.querySelector('input[type=file]')!, {
    target: { files: [file] },
  })
  expect(await screen.findByText('File preview')).toBeTruthy()
  const paste = screen.getByRole<HTMLTextAreaElement>('textbox')
  expect(paste.value.length).toBe(0)
  fireEvent.click(screen.getByText('Detect Updates/Dupes'))
  expect(screen.getByText('File preview')).toBeTruthy()
  fireEvent.change(paste, {
    target: {
      value: JSON.stringify({
        format: 'ZOOD',
        source: 'Pasted',
        padding: 'x'.repeat(2_100_000),
      }),
    },
  })
  expect(screen.queryByText('File preview')).toBeNull()
  expect(screen.queryByText('Pasted')).toBeNull()
  const confirm = screen.getByText('Update Database').closest('button')!
  expect(confirm.disabled).toBe(true)
  fireEvent.change(paste, {
    target: { value: '{"format":"ZOOD","source":"Edited"}' },
  })
  expect(await screen.findByText('Edited')).toBeTruthy()
  expect(confirm.disabled).toBe(false)
  expect(screen.queryByText('large.json')).toBeNull()
})

it('downloads a multi-megabyte JSON Blob and restores every disc', {
  timeout: 20000,
}, async () => {
  const source = new ZzzDatabase(2, new SandboxStorage())
  source.dbMeta.set({ name: 'Music 🎵' })
  // Long IDs exercise large files without needing thousands of records.
  for (let i = 0; i < 512; i++) {
    source.discs.set(`zzz_disc_${i}_${'d'.repeat(4096)}`, {
      setKey: 'FangedMetal',
      rarity: 'S',
      level: 0,
      slotKey: '1',
      mainStatKey: 'hp',
      substats: [],
      location: '',
      lock: false,
      trash: false,
    })
  }
  await source.toExtraLocalDB()
  settings()
  const createObjectURL = vi.fn((_blob: Blob) => 'blob:backup')
  const revokeObjectURL = vi.fn()
  vi.stubGlobal(
    'URL',
    class extends URL {
      static override createObjectURL = createObjectURL
      static override revokeObjectURL = revokeObjectURL
    }
  )
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(() => {})
  fireEvent.click(screen.getAllByText('Download')[1])
  expect(createObjectURL).toHaveBeenCalledOnce()
  const [blob] = createObjectURL.mock.calls[0]
  expect(blob.size).toBeGreaterThan(2_000_000)
  expect(blob.type).toContain('application/json')
  expect(click.mock.contexts[0]).toMatchObject({
    href: 'blob:backup',
    download: expect.stringMatching(/^Music_🎵_.*\.json$/),
    isConnected: false,
  })
  await waitFor(() =>
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:backup')
  )
  const reader = new FileReader()
  const contents = new Promise<string>((resolve, reject) => {
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
  })
  reader.readAsText(blob)
  const restored = new ZzzDatabase(1, new SandboxStorage())
  importZOOD(restored, JSON.parse(await contents), false, false)
  expect(restored.dbMeta.get().name).toBe('Music 🎵')
  expect(restored.exportZOOD().discs).toEqual(source.exportZOOD().discs)
})

it('persists an inactive rename even when another tab edits the active slot during compression', async () => {
  const saved = new ZzzDatabase(2, new SandboxStorage())
  saved.dbMeta.set({ name: 'Before' })
  await saved.toExtraLocalDB()
  const view = settings()
  const name = screen.getByDisplayValue('Before')
  fireEvent.change(name, { target: { value: 'After' } })
  fireEvent.blur(name)
  new ZzzDatabase(1, new DBLocalStorage(localStorage)).dbMeta.set({
    name: 'Elsewhere',
  })
  const key = 'zzz_databaseRevision'
  localStorage.setItem(key, 'other')
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key }))
  })
  await waitFor(() =>
    expect(localStorage.getItem('zzz_extraDatabaseSummary_2')).toContain(
      'After'
    )
  )
  expect(screen.getByDisplayValue('Elsewhere')).toBeTruthy()
  expect(screen.getByDisplayValue('After')).toBeTruthy()
  expect(localStorage.getItem(key)).not.toBe('other')
  view.unmount()
  settings()
  expect(screen.getByDisplayValue('After')).toBeTruthy()
})

it('rejects a conflicting inactive rename and shows the winning edit', async () => {
  const saved = new ZzzDatabase(2, new SandboxStorage())
  saved.dbMeta.set({ name: 'Before' })
  await saved.toExtraLocalDB()
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
  settings()
  const name = screen.getByDisplayValue('Before')
  fireEvent.change(name, { target: { value: 'Obsolete' } })
  fireEvent.blur(name)
  saved.dbMeta.set({ name: 'Winner' })
  const key = 'zzz_extraDatabase_2'
  localStorage.setItem(
    key,
    JSON.stringify({
      ...ZzzDatabase.loadBackup(2),
      zzz_dbMeta: JSON.stringify(saved.dbMeta.get()),
    })
  )
  localStorage.removeItem('zzz_extraDatabaseSummary_2')
  localStorage.setItem('zzz_databaseRevision', 'other')
  await waitFor(() => expect(alert).toHaveBeenCalledOnce())
  expect(screen.getByDisplayValue('Winner')).toBeTruthy()
  expect(ZzzDatabase.loadBackup(2).zzz_dbMeta).toContain('Winner')
})

it('keeps the pre-sync copy and restores a failed inactive deletion before a retry', async () => {
  const saved = new ZzzDatabase(2, new SandboxStorage())
  saved.chars.getOrCreate('Anby')
  saved.dbMeta.set({ name: 'Keep' })
  await saved.toExtraLocalDB()
  const backup = 'zzzLiveImportBackup_2'
  localStorage.setItem(backup, 'original')
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
  settings()
  const write = Storage.prototype.setItem
  const writes = vi
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(function (this: Storage, key, value) {
      if (key === 'zzz_extraDatabase_2') throw Error('Storage full')
      write.call(this, key, value)
    })
  fireEvent.click(screen.getAllByText('Delete')[1])
  await waitFor(() => expect(alert).toHaveBeenCalledOnce())
  expect(localStorage.getItem(backup)).toBe('original')
  expect(screen.getByDisplayValue('Keep')).toBeTruthy()
  writes.mockRestore()
  const revision = localStorage.getItem('zzz_databaseRevision')
  fireEvent.click(screen.getAllByText('Delete')[1])
  // Closing the page before the copy is ready deletes nothing.
  act(() => {
    window.dispatchEvent(new Event('pagehide'))
  })
  expect(localStorage.getItem(backup)).toBe('original')
  expect(savedSlot(2).chars.size).toBe(1)
  await screen.findByDisplayValue('Database 2')
  expect(localStorage.getItem(backup)).toBeNull()
  expect(localStorage.getItem('zzz_databaseRevision')).not.toBe(revision)
  expect(alert).toHaveBeenCalledOnce()
})

it('treats Enter followed by blur as one successful inactive rename', async () => {
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
  settings()
  const name = screen.getByDisplayValue('Database 2')
  fireEvent.change(name, { target: { value: 'New name' } })
  fireEvent.keyDown(name, { key: 'Enter' })
  fireEvent.blur(name)
  await waitFor(() =>
    expect(localStorage.getItem('zzz_extraDatabaseSummary_2')).toContain(
      'New name'
    )
  )
  expect(alert).not.toHaveBeenCalled()
  expect(screen.getByDisplayValue('New name')).toBeTruthy()
})

it('retains a pending inactive rename while switching between two other slots', async () => {
  const saved = new ZzzDatabase(2, new SandboxStorage())
  saved.dbMeta.set({ name: 'Before' })
  await saved.toExtraLocalDB()
  const view = settings()
  const name = screen.getByDisplayValue('Before')
  fireEvent.change(name, { target: { value: 'After' } })
  fireEvent.blur(name)
  fireEvent.click(screen.getAllByText('Swap')[1])
  await waitFor(() =>
    expect(localStorage.getItem('zzz_extraDatabaseSummary_2')).toContain(
      'After'
    )
  )
  view.unmount()
  settings()
  expect(screen.getByDisplayValue('After')).toBeTruthy()
})

it('leaves the live backup pending on Settings access and opens only the inactive slot being renamed', async () => {
  const active = new ZzzDatabase(1, new DBLocalStorage(localStorage))
  active.dbMeta.set({ name: 'Active' })
  for (const slot of [2, 3, 4] as const) {
    const db = new ZzzDatabase(slot, new SandboxStorage())
    db.dbMeta.set({ name: `Saved ${slot}` })
    await db.toExtraLocalDB()
  }
  const reads = vi.spyOn(Storage.prototype, 'getItem')
  const view = settings()
  expect(screen.getByDisplayValue('Active')).toBeTruthy()
  expect(localStorage.getItem('zzz_extraDatabase_1')).toBeNull()
  const name = screen.getByDisplayValue('Saved 2')
  const encode = vi.spyOn(window, 'btoa')
  expect(reads).not.toHaveBeenCalledWith('zzz_extraDatabase_2')
  fireEvent.change(name, { target: { value: 'Renamed' } })
  fireEvent.blur(name)
  expect(encode).not.toHaveBeenCalled()
  expect(reads).toHaveBeenCalledWith('zzz_extraDatabase_2')
  expect(reads).not.toHaveBeenCalledWith('zzz_extraDatabase_3')
  expect(reads).not.toHaveBeenCalledWith('zzz_extraDatabase_4')
  await waitFor(() =>
    expect(localStorage.getItem('zzz_extraDatabaseSummary_2')).toContain(
      'Renamed'
    )
  )
  view.unmount()
  settings()
  expect(screen.getByDisplayValue('Renamed')).toBeTruthy()
})

async function previewUpload(data: object) {
  fireEvent.click(screen.getAllByText('Upload')[0])
  fireEvent.change(await screen.findByRole('textbox'), {
    target: {
      value: JSON.stringify({ format: 'ZOOD', source: 'Scan', ...data }),
    },
  })
  await screen.findByText('Scan', undefined, slowWait)
}

const listItems = (label: string) =>
  within(screen.getByRole('list', { name: label }))
    .getAllByRole('listitem')
    .map(({ textContent }) => textContent)

it('counts rejected discs in the upload preview, names what is unknown and warns about removals', async () => {
  const db = new ZzzDatabase(1, new DBLocalStorage(localStorage))
  db.discs.new({ ...disc, setKey: 'SwingJazz' })
  settings()
  const markup = '<strong>$t(count.new)</strong> & {{type}}'
  const long = 'x'.repeat(5000)
  await previewUpload({
    discs: [
      disc,
      { ...disc, setKey: 'NewSet' },
      { ...disc, setKey: 'NewSet' },
      { ...disc, setKey: markup, rarity: undefined },
      { ...disc, setKey: long },
      { ...disc, slotKey: '4', mainStatKey: 'pen_' },
      { ...disc, substats: [{ key: 'hp', upgrades: 1 }] },
      null,
    ],
  })
  expect(screen.getByText(/^Invalid:/).textContent).toBe('Invalid: 7 / 8')
  expect(listItems('Reasons')).toEqual([
    'Unknown set: NewSet × 2',
    `Unknown set: ${markup} · Unknown rarity: missing`,
    `Unknown set: ${'x'.repeat(60)}…`,
    'Main stat not possible in slot 4: pen_',
    'Main stat is also a substat: hp',
    'Entry could not be read',
  ])
  const rows = screen.getAllByRole<HTMLTextAreaElement>('textbox')[1]
  expect(rows.disabled).toBe(true)
  expect(rows.value).toContain(`"setKey": "${'x'.repeat(60)}…"`)
  expect(screen.getByText('Removed:').textContent).toBe('Removed: 1')
  const warning =
    "Invalid discs don't count as present in the import. A disc you still own can be removed if its entry was rejected."
  expect(screen.getByText(warning)).toBeTruthy()
  fireEvent.click(screen.getByText('Delete items not in import'))
  expect(screen.queryByText('Removed:')).toBeNull()
  expect(screen.queryByText(warning)).toBeNull()
  expect(screen.getByText(/^Invalid:/)).toBeTruthy()
})

it('lists unknown and unreadable substats in the upload preview without duplicate key warnings', async () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  settings()
  const markup = '<strong>$t(count.new)</strong> & {{type}}'
  const long = 'x'.repeat(5000)
  await previewUpload({
    discs: [
      {
        ...disc,
        substats: [
          { key: 'crit_', upgrades: 2 },
          { key: '', upgrades: 0 },
        ],
      },
      {
        ...disc,
        substats: [
          { key: 'shear_', upgrades: 1 },
          { key: 'madeUpStat', upgrades: 2 },
        ],
      },
      { ...disc, substats: [{ key: markup, upgrades: 1 }] },
      { ...disc, substats: [{ key: long, upgrades: 1 }] },
      { ...disc, substats: [{ upgrades: 1 }] },
      { ...disc, substats: [{ key: 'crit_', upgrades: 1 }, null] },
      { ...disc, substats: 'bad' },
    ],
  })
  expect(screen.getByText(/^Invalid:/).textContent).toBe('Invalid: 6 / 7')
  expect(listItems('Reasons')).toEqual([
    'Unknown substat: shear_ · Unknown substat: madeUpStat',
    `Unknown substat: ${markup}`,
    `Unknown substat: ${'x'.repeat(60)}…`,
    'Unknown substat: missing',
    'Substats could not be read × 2',
  ])
  expect(errors).not.toHaveBeenCalled()
})

/** The lines of a section of the upload preview, without its heading. */
function previewSection(heading: string) {
  const card = screen
    .getAllByText(heading, { exact: false, selector: 'p' })
    .map((title) => title.closest<HTMLElement>('.MuiCard-root')!)
    .find((card) => within(card).queryByText(/^Merged Total:/))!
  // The heading starts with an icon.
  return Array.from(card.querySelectorAll('p'), (line) =>
    line.textContent?.trim()
  )
}

it('previews new, updated and unchanged Agents as they are stored after confirming', {
  timeout: 30000,
}, async () => {
  const db = new ZzzDatabase(1, new DBLocalStorage(localStorage))
  for (const key of ['Anby', 'Billy', 'Nicole', 'Koleda'] as const)
    db.chars.getOrCreate(key)
  db.discs.new({ ...disc, setKey: 'SwingJazz' })
  settings()
  await previewUpload({
    characters: [
      { key: 'Anby', level: 50, promotion: 4 },
      { key: 'Billy' },
      { key: 'Ellen', level: 30, promotion: 2, basic: 3, mindscape: 1 },
      { key: 'NewAgent' },
    ],
    discs: [
      { ...disc, location: 'Billy' },
      { ...disc, slotKey: '2', mainStatKey: 'atk', location: 'Billy' },
      { ...disc, setKey: 'NewSet' },
      { ...disc, slotKey: '3', mainStatKey: 'def', location: 'Grace' },
    ],
  })
  const lines = [
    'Agents: 5',
    'New: 2 / 5',
    'Unchanged: 1 / 5',
    'Updated: 1 / 5',
    'Not in Import (kept): 2',
    'Merged Total: 4 -> 6',
    'Invalid: 1 / 5',
  ]
  expect(previewSection('Agents:')).toEqual(lines)
  // Deleting is on, and only applies to the disc.
  expect(screen.getByText(/^Removed:/).textContent).toBe('Removed: 1')
  fireEvent.click(screen.getByText('Delete items not in import'))
  expect(previewSection('Agents:')).toEqual(lines)
  fireEvent.click(screen.getByText('Delete items not in import'))

  fireEvent.click(screen.getByText('Update Database'))
  await waitFor(() => expect(savedSlot(1).chars.size).toBe(6), slowWait)
  const { chars } = savedSlot(1)
  expect([...chars.keys].sort()).toEqual([
    'Anby',
    'Billy',
    'Ellen',
    'Grace',
    'Koleda',
    'Nicole',
  ])
  expect(chars.get('Anby')?.level).toBe(50)
  expect(chars.get('Billy')?.level).toBe(60)
  expect(chars.get('Ellen')).toMatchObject({
    level: 30,
    basic: 3,
    mindscape: 1,
  })
})

it('previews what an upload does to W-Engines and stores exactly that', {
  timeout: 30000,
}, async () => {
  const db = new ZzzDatabase(1, new DBLocalStorage(localStorage))
  const engine = {
    key: 'SteamOven',
    level: 60,
    modification: 5,
    phase: 1,
    location: '',
    lock: false,
  } as const
  db.wengines.new({ ...engine, location: 'Anby', lock: true })
  db.wengines.new({ ...engine, key: 'TheVault' })
  db.wengines.new({ ...engine, key: 'HellfireGears' })
  settings()
  await previewUpload({
    wengines: [
      { ...engine, key: 'DeepSeaVisitor', id: 'zzz_wengine_0' },
      { ...engine, phase: 2 },
      { ...engine, key: 'TheVault' },
      { ...engine, key: 'NewEngine' },
    ],
  })
  const removals =
    "Invalid W-Engines don't count as present in the import. A W-Engine you still own can be removed if its entry was rejected."
  expect(previewSection('W-Engines:')).toEqual([
    'W-Engines: 4',
    'New: 1 / 4',
    'Unchanged: 1 / 4',
    'Upgraded: 1 / 4',
    'Removed: 1',
    removals,
    'Merged Total: 3 -> 3',
    'Invalid: 1 / 4',
  ])
  const option = screen.getByText('Delete items not in import')
  const dups = screen.getByText('Detect Updates/Dupes')
  fireEvent.click(dups)
  expect(previewSection('W-Engines:')).toContain('New: 3 / 4')
  fireEvent.click(dups)
  fireEvent.click(option)
  expect(previewSection('W-Engines:')).toEqual([
    'W-Engines: 4',
    'New: 1 / 4',
    'Unchanged: 1 / 4',
    'Upgraded: 1 / 4',
    'Not in Import: 1',
    'Merged Total: 3 -> 4',
    'Invalid: 1 / 4',
  ])
  fireEvent.click(screen.getByText('Update Database'))
  await waitFor(
    () =>
      expect(savedSlot(1).wengines.values).toEqual([
        { ...engine, phase: 2, location: 'Anby', id: 'zzz_wengine_0' },
        { ...engine, key: 'TheVault', id: 'zzz_wengine_1' },
        { ...engine, key: 'HellfireGears', id: 'zzz_wengine_2' },
        { ...engine, key: 'DeepSeaVisitor', id: 'zzz_wengine_3' },
      ]),
    slowWait
  )
})

async function tooltip(button: HTMLElement) {
  fireEvent.mouseOver(button)
  const text = (await screen.findByRole('tooltip')).textContent
  fireEvent.mouseLeave(button)
  await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())
  return text
}

function addSquad(db: ZzzDatabase, key: 'Anby' | 'Billy' | 'JuFufu', n = 0) {
  const optConfigId = db.optConfigs.new({
    levelLow: n,
    generatedBuildListId: db.generatedBuildList.new({
      buildDate: n,
      builds: [],
    }),
  })
  db.teams.set(key, { teammates: [{ characterKey: key, optConfigId }] })
}

it('explains each combination of the options, and does that', {
  timeout: 30000,
}, async () => {
  const db = new ZzzDatabase(1, new DBLocalStorage(localStorage))
  const engine = { key: 'SteamOven', level: 60, modification: 5 } as const
  db.discs.new({ ...disc, setKey: 'SwingJazz' })
  db.wengines.new({ ...engine, phase: 1, location: '', lock: false })
  addSquad(db, 'Anby')
  const source = new ZzzDatabase(2, new SandboxStorage())
  addSquad(source, 'Anby', 1)
  settings()
  await previewUpload({
    ...source.exportZOOD(),
    format: 'ZOOD',
    source: 'Scan',
    discs: [disc],
    wengines: [{ ...engine, key: 'TheVault' }],
  })
  const dups = screen.getByText('Detect Updates/Dupes')
  const option = screen.getByText('Delete items not in import')
  const replaces =
    'Squads, search settings, search results and notes in the import replace those of the same Agents. Other Agents keep theirs. Your saved builds stay, and those in the import are added.'
  const matching =
    'Match imported discs and W-Engines to your inventory and merge upgrades and duplicates.'
  const adding =
    'Add imported discs and W-Engines to your inventory without checking for upgrades or duplicates. None of yours will be deleted.'
  const partial =
    'Assume the import is a partial inventory. Nothing will be deleted. Agents keep their squads, search settings, search results and notes. The import only adds squads and notes to Agents without them, and its saved builds.'
  const removed = () => screen.queryAllByText(/^Removed:/).length
  const replaced = () => previewSection('Squads:').includes('Replaced: 1 / 1')

  expect(await tooltip(dups)).toBe(matching)
  expect(await tooltip(option)).toBe(
    `Treat the import as your full inventory. If it contains any valid discs, delete discs missing from the import. The same applies to W-Engines. ${replaces}`
  )
  expect([removed(), replaced()]).toEqual([2, true])

  fireEvent.click(dups)
  expect(await tooltip(dups)).toBe(adding)
  expect(await tooltip(option)).toBe(
    `No discs or W-Engines will be deleted while Detect Updates/Dupes is off. ${replaces}`
  )
  expect([removed(), replaced()]).toEqual([0, true])

  fireEvent.click(option)
  expect(await tooltip(dups)).toBe(adding)
  expect(await tooltip(option)).toBe(partial)
  expect([removed(), replaced()]).toEqual([0, false])

  fireEvent.click(dups)
  expect(await tooltip(dups)).toBe(matching)
  expect(await tooltip(option)).toBe(partial)
  expect([removed(), replaced()]).toEqual([0, false])
})

it.each([true, false])(
  'previews which squads and notes an upload replaces, and stores exactly that (Delete items not in import: %s)',
  {
    timeout: 30000,
  },
  async (replace) => {
    const db = new ZzzDatabase(1, new DBLocalStorage(localStorage))
    addSquad(db, 'Billy')
    addSquad(db, 'JuFufu')
    db.charMeta.set('JuFufu', { description: 'Mine' })
    const source = new ZzzDatabase(2, new SandboxStorage())
    addSquad(source, 'Anby', 1)
    addSquad(source, 'JuFufu', 2)
    source.charMeta.set('JuFufu', { description: 'Theirs' })
    settings()
    await previewUpload({ ...source.exportZOOD(), source: 'Scan' })
    if (!replace)
      fireEvent.click(screen.getByText('Delete items not in import'))
    expect(previewSection('Squads:')).toEqual([
      'Squads: 2',
      'New: 1 / 2',
      'Unchanged: 0 / 2',
      ...(replace
        ? [
            'Replaced: 1 / 2',
            'Not in Import (kept): 1',
            'Merged Total: 2 -> 3',
            'The import replaces the squad, search settings and search results of: Ju Fufu',
            'The import replaces the note of: Ju Fufu',
          ]
        : [
            'Replaced: 0 / 2',
            'Different in Import (kept): 1 / 2',
            'Not in Import (kept): 1',
            'Merged Total: 2 -> 3',
          ]),
    ])
    fireEvent.click(screen.getByText('Update Database'))
    await waitFor(() => expect(savedSlot(1).teams.size).toBe(3), slowWait)
    const saved = savedSlot(1)
    const levelLow = (key: 'Anby' | 'Billy' | 'JuFufu') =>
      saved.optConfigs.get(saved.teams.get(key)?.teammates[0].optConfigId)
        ?.levelLow
    expect([levelLow('Anby'), levelLow('Billy'), levelLow('JuFufu')]).toEqual([
      1,
      0,
      replace ? 2 : 0,
    ])
    expect(saved.optConfigs.size).toBe(3)
    expect(saved.generatedBuildList.size).toBe(3)
    expect(saved.charMeta.get('JuFufu').description).toBe(
      replace ? 'Theirs' : 'Mine'
    )
  }
)

it.each([true, false])(
  'previews whose gear protection an upload turns on or off, and stores that (Delete items not in import: %s)',
  {
    timeout: 30000,
  },
  async (replace) => {
    const db = new ZzzDatabase(1, new DBLocalStorage(localStorage))
    db.charMeta.set('Anby', { description: 'Mine' })
    db.charMeta.set('Billy', { keepGear: true })
    db.charMeta.set('JuFufu', { description: 'Mine', keepGear: true })
    const source = new ZzzDatabase(2, new SandboxStorage())
    source.charMeta.set('Anby', { description: 'Mine', keepGear: true })
    source.charMeta.set('Billy', { keepGear: false })
    source.charMeta.set('JuFufu', { description: 'Theirs' })
    settings()
    await previewUpload({ ...source.exportZOOD(), source: 'Scan' })
    if (!replace)
      fireEvent.click(screen.getByText('Delete items not in import'))
    expect(previewSection('Squads:')).toEqual([
      'Squads: 0',
      'New: 0 / 0',
      'Unchanged: 0 / 0',
      'Replaced: 0 / 0',
      'Merged Total: 0 -> 0',
      ...(replace
        ? [
            'The import replaces the note of: Ju Fufu',
            'The import turns on "Keep this Agent\'s gear" for: Anby',
            'The import turns off "Keep this Agent\'s gear" for: Billy',
          ]
        : ['The import turns on "Keep this Agent\'s gear" for: Anby']),
    ])
    fireEvent.click(screen.getByText('Update Database'))
    await waitFor(
      () => expect(savedSlot(1).charMeta.get('Anby').keepGear).toBe(true),
      slowWait
    )
    const saved = savedSlot(1)
    expect(saved.charMeta.get('Billy').keepGear).toBe(!replace)
    expect(saved.charMeta.get('JuFufu').keepGear).toBe(true)
  }
)

it('names unknown Agents and W-Engines as invalid', async () => {
  settings()
  await previewUpload({
    characters: [
      { id: 'NewAgent', key: 'NewAgent' },
      { id: 'Anby', key: 'Anby' },
    ],
    wengines: [
      { id: '1', key: 'NewEngine' },
      { id: '2', key: 'NewEngine' },
      { id: '3', key: 'SteamOven' },
    ],
  })
  // One list for each section.
  expect(
    screen
      .getAllByRole('list', { name: 'Reasons' })
      .map((list) => list.textContent)
  ).toEqual(['Unknown W-Engine: NewEngine × 2', 'Unknown Agent: NewAgent'])
  expect(previewSection('W-Engines:')).toContain('Invalid: 2 / 3')
  expect(previewSection('Agents:')).toContain('Invalid: 1 / 2')
})

it.each([true, false])(
  'previews squads imported without unknown teammates and stores them cleanly (Delete items not in import: %s)',
  {
    timeout: 30000,
  },
  async (replace) => {
    const db = new ZzzDatabase(1, new DBLocalStorage(localStorage))
    addSquad(db, 'JuFufu', 1)
    db.teams.setTeammate('JuFufu', 'Billy', 0)
    db.teams.set('JuFufu', { enemyDef: 100 })
    db.teams.set('Billy', {
      teammates: [{ characterKey: 'Billy' }, { characterKey: 'Nicole' }],
      enemyDef: 300,
    })

    const source = new ZzzDatabase(2, new SandboxStorage())
    addSquad(source, 'Anby', 2)
    source.teams.set('Anby', { enemyDef: 200 })
    addSquad(source, 'JuFufu', 3)
    source.teams.set('JuFufu', { enemyDef: 400 })
    source.teams.setBangboo('JuFufu', 'Snap')
    source.teams.set('Billy', {
      teammates: [{ characterKey: 'Billy' }, { characterKey: 'Nicole' }],
      enemyDef: 300,
    })

    const markup = '<strong>$t(count.new)</strong> & {{type}}'
    const long = 'x'.repeat(5000)
    const exported = JSON.parse(JSON.stringify(source.exportZOOD()))
    const anbyTeam = exported.teams.find((t: { id: string }) => t.id === 'Anby')
    anbyTeam.teammates.push({ characterKey: markup }, { characterKey: long })
    const jufufuTeam = exported.teams.find(
      (t: { id: string }) => t.id === 'JuFufu'
    )
    jufufuTeam.teammates.push(
      { characterKey: 'FutureDealer' },
      { characterKey: 'Nicole' }
    )
    jufufuTeam.targetAgent = 'FutureDealer'
    const billyTeam = exported.teams.find(
      (t: { id: string }) => t.id === 'Billy'
    )
    billyTeam.teammates.splice(1, 0, { characterKey: 'FutureAgent' })
    exported.teams.push({
      id: 'NewAgent',
      teammates: [{ characterKey: 'NewAgent' }, { characterKey: 'Anby' }],
    })

    settings()
    await previewUpload({ ...exported, source: 'Scan' })
    if (!replace)
      fireEvent.click(screen.getByText('Delete items not in import'))

    expect(previewSection('Squads:')).toEqual([
      'Squads: 3',
      'New: 1 / 3',
      'Unchanged: 1 / 3',
      ...(replace
        ? [
            'Replaced: 1 / 3',
            'Merged Total: 2 -> 3',
            'The import replaces the squad, search settings and search results of: Ju Fufu',
          ]
        : [
            'Replaced: 0 / 3',
            'Different in Import (kept): 1 / 3',
            'Merged Total: 2 -> 3',
          ]),
      'The import leaves out unknown teammates from:',
    ])
    expect(listItems('The import leaves out unknown teammates from:')).toEqual([
      `Anby: ${markup}, ${'x'.repeat(60)}…`,
      ...(replace ? ['Ju Fufu: FutureDealer'] : []),
      'Billy: FutureAgent',
    ])

    fireEvent.click(screen.getByText('Update Database'))
    await waitFor(() => expect(savedSlot(1).teams.size).toBe(3), slowWait)
    const saved = savedSlot(1)
    expect(saved.teams.get('NewAgent' as never)).toBeUndefined()
    expect(
      saved.teams.get('Anby')?.teammates.map((t) => t.characterKey)
    ).toEqual(['Anby'])
    expect(saved.teams.get('Anby')?.enemyDef).toBe(200)
    expect(
      saved.optConfigs.get(saved.teams.get('Anby')?.teammates[0].optConfigId)
        ?.levelLow
    ).toBe(2)

    if (replace) {
      expect(
        saved.teams.get('JuFufu')?.teammates.map((t) => t.characterKey)
      ).toEqual(['JuFufu', 'Nicole'])
      expect(saved.teams.get('JuFufu')?.enemyDef).toBe(400)
      expect(saved.teams.get('JuFufu')?.bangboo?.key).toBe('Snap')
      expect(saved.teams.get('JuFufu')).not.toHaveProperty('targetAgent')
      expect(
        saved.optConfigs.get(
          saved.teams.get('JuFufu')?.teammates[0].optConfigId
        )?.levelLow
      ).toBe(3)
    } else {
      expect(
        saved.teams.get('JuFufu')?.teammates.map((t) => t.characterKey)
      ).toEqual(['JuFufu', 'Billy'])
      expect(saved.teams.get('JuFufu')?.enemyDef).toBe(100)
    }
  }
)

function editAsOtherTab(db: ZzzDatabase) {
  db.dbMeta.set({ name: 'Other tab' })
  db.discs.new({ ...disc, slotKey: '2', mainStatKey: 'atk' })
}

/** Compress another tab's edit of slot 2 now, so a test can store it at once. */
async function prepareInactiveEdit() {
  const other = savedSlot(2)
  editAsOtherTab(other)
  await other.toExtraLocalDB()
  const keys = ['zzz_extraDatabase_2', 'zzz_extraDatabaseSummary_2']
  const values = keys.map((key) => localStorage.getItem(key)!)
  localStorage.clear()
  return () => keys.forEach((key, i) => localStorage.setItem(key, values[i]))
}

const databaseChanged =
  'Your saved databases changed while the upload was saving, so nothing was uploaded. Check the preview, then select Update Database again.'

const refusals = [
  { slot: 1, state: 'active', when: 'before', event: true },
  { slot: 1, state: 'active', when: 'after', event: false },
  { slot: 2, state: 'inactive', when: 'before', event: true },
  { slot: 2, state: 'inactive', when: 'after', event: false },
] as const

const savedDiscs = (slot: 1 | 2) =>
  savedSlot(slot).discs.values.map(({ slotKey }) => slotKey)

/** Upload to `target` while another tab edits `changed`. */
async function refuseUpload(target: 1 | 2, changed: 1 | 2, event: boolean) {
  const editInactive = await prepareInactiveEdit()
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
  settings()
  const button = await openUpload(target)
  expect(screen.queryByText('Removed:')).toBeNull()
  fireEvent.click(button)
  if (changed === 1) editAsOtherTab(savedSlot(1))
  else editInactive()
  changeRevision(event)
  await waitFor(() => expect(alert).toHaveBeenCalled(), slowWait)
  expect(alert.mock.calls).toEqual([[databaseChanged]])
  expect(savedSlot(changed).dbMeta.get().name).toBe('Other tab')
  expect(savedDiscs(changed)).toEqual(['2'])
  return { alert, button }
}

/** The refused file is still loaded, and a second click saves it. */
async function expectRetrySaves(button: HTMLButtonElement, target: 1 | 2) {
  expect(screen.getByText('import.json')).toBeTruthy()
  expect(button.disabled).toBe(false)
  fireEvent.click(button)
  await waitFor(
    () => expect(savedSlot(target).dbMeta.get().name).toBe('Uploaded'),
    slowWait
  )
  expect(savedDiscs(target)).toEqual(['1'])
  await waitFor(() => expect(screen.queryByText('import.json')).toBeNull())
}

it.each(refusals)(
  'reports an upload refused because another tab changed the $state slot, when the page reloads it $when the save notices',
  {
    timeout: 30000,
  },
  async ({ slot, event }) => {
    const { alert, button } = await refuseUpload(slot, slot, event)
    // The upload would now delete the other tab's new disc.
    expect(screen.getByText('Removed:')).toBeTruthy()
    await expectRetrySaves(button, slot)
    expect(alert).toHaveBeenCalledOnce()
  }
)

it.each(refusals)(
  'reports an upload to the $state slot refused because another tab changed a different slot, when the page reloads it $when the save notices',
  {
    timeout: 30000,
  },
  async ({ slot, event }) => {
    const changed = slot === 1 ? 2 : 1
    const { alert, button } = await refuseUpload(slot, changed, event)
    expect(savedSlot(slot).dbMeta.get().name).toBe(`Database ${slot}`)
    expect(savedDiscs(slot)).toEqual([])
    // The other tab's new disc isn't in this slot's preview.
    expect(screen.queryByText('Removed:')).toBeNull()
    await expectRetrySaves(button, slot)
    expect(savedSlot(changed).dbMeta.get().name).toBe('Other tab')
    expect(savedDiscs(changed)).toEqual(['2'])
    expect(alert).toHaveBeenCalledOnce()
  }
)

// Live Import also edits the active slot in this tab, which reloads nothing.
it('reports an upload to the inactive slot refused because this tab changed the active slot', {
  timeout: 30000,
}, async () => {
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
  settings()
  const button = await openUpload(2)
  fireEvent.click(button)
  const name = screen.getByDisplayValue('Database 1')
  fireEvent.change(name, { target: { value: 'This tab' } })
  fireEvent.blur(name)
  await waitFor(() => expect(alert).toHaveBeenCalled(), slowWait)
  expect(alert.mock.calls).toEqual([[databaseChanged]])
  expect(savedSlot(2).dbMeta.get().name).toBe('Database 2')
  expect(savedDiscs(2)).toEqual([])
  await expectRetrySaves(button, 2)
  expect(savedSlot(1).dbMeta.get().name).toBe('This tab')
  expect(alert).toHaveBeenCalledOnce()
})

it('keeps the refused file loaded when another tab swaps the slots', {
  timeout: 30000,
}, async () => {
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
  settings()
  const button = await openUpload(1)
  fireEvent.click(button)
  const other = savedSlot(2)
  expect(other.swapStorage(savedSlot(1))).toBe(true)
  changeRevision()
  await waitFor(() => expect(alert).toHaveBeenCalled(), slowWait)
  expect(alert.mock.calls).toEqual([[databaseChanged]])
  expect(screen.getByText('import.json')).toBeTruthy()
  expect(screen.getByText('Update Database').closest('button')!.disabled).toBe(
    false
  )
})

const liveImportTookOver =
  'Live Import now manages this inventory, so nothing was uploaded. Turn off Live Import in Settings to upload a file.'

async function expectLiveImportRefusal(
  alert: { mock: { calls: unknown[][] } },
  slot: 1 | 2
) {
  await waitFor(() => expect(alert).toHaveBeenCalled(), slowWait)
  await waitFor(() => expect(screen.queryByText('import.json')).toBeNull())
  expect(alert.mock.calls).toEqual([[liveImportTookOver]])
  expect(savedSlot(slot).dbMeta.get().name).toBe('Linked')
  expect(savedSlot(slot).discs.size).toBe(0)
}

it.each(refusals)(
  'reports an upload refused because Live Import was turned on for the $state slot, when the page hears of it $when the save notices',
  {
    timeout: 30000,
  },
  async ({ slot, event }) => {
    stubLiveImport({ enabled: false })
    // Link the live slot, or store a linked backup for the inactive one.
    const storage =
      slot === 1 ? new DBLocalStorage(localStorage) : new SandboxStorage()
    const db = new ZzzDatabase(slot, storage)
    db.dbMeta.set({ name: 'Linked' })
    storage.setString('zzz_liveImport', linked(slot))
    if (slot === 2) await new ZzzDatabase(slot, storage).toExtraLocalDB()
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    settings()
    fireEvent.click(await openUpload(slot))
    localStorage.setItem('zzzLiveImportEnabled', 'true')
    if (event) otherTabEvent('zzzLiveImportEnabled')
    await expectLiveImportRefusal(alert, slot)
  }
)

it.each([
  ['before', true],
  ['after', false],
] as const)(
  'reports an upload refused because another tab linked the slot to Live Import, when the page reloads it %s the save notices',
  {
    timeout: 30000,
  },
  async (_when, event) => {
    stubLiveImport({ enabled: true })
    savedSlot(1).dbMeta.set({ name: 'Linked' })
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    settings()
    fireEvent.click(await openUpload(1))
    localStorage.setItem('zzz_liveImport', linked(1))
    changeRevision(event)
    await expectLiveImportRefusal(alert, 1)
  }
)

it('closes the dialog as Live Import locks the slot, before the upload can be confirmed', {
  timeout: 30000,
}, async () => {
  stubLiveImport({ enabled: false })
  localStorage.setItem('zzz_liveImport', linked(1))
  settings()
  const button = await openUpload(1)
  localStorage.setItem('zzzLiveImportEnabled', 'true')
  const lockText = i18n.t('ui:liveImport.lockedInventory')
  let clickable: boolean | undefined
  await waitFor(() => {
    // Outside act, so React's passive effects are still pending when the lock
    // shows. A click could then start an upload the closing dialog discards.
    if (clickable === undefined && !screen.queryByText(lockText))
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'zzzLiveImportEnabled' })
      )
    screen.getByText(lockText)
    clickable ??= button.isConnected
  }, slowWait)
  expect(clickable).toBe(false)
})

it.each([
  ['closes the dialog', () => fireEvent.keyDown(paste(), { key: 'Escape' })],
  [
    'changes the pasted data',
    () => fireEvent.change(paste(), { target: { value: '{' } }),
  ],
  [
    'chooses another file',
    () =>
      fireEvent.change(document.querySelector('input[type=file]')!, {
        target: { files: [new File(['{}'], 'another.json')] },
      }),
  ],
  [
    'changes an option',
    () => fireEvent.click(screen.getByText('Detect Updates/Dupes')),
  ],
] as const)(
  'says nothing when the user %s during an upload',
  {
    timeout: 30000,
  },
  async (_action, cancel) => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    settings()
    const button = await openUpload(1)
    const encode = vi.spyOn(window, 'btoa')
    fireEvent.click(button)
    cancel()
    // Encoding is the last step before the save checks whether it may commit.
    await waitFor(() => expect(encode).toHaveBeenCalled(), slowWait)
    await act(() => new Promise((resolve) => setTimeout(resolve)))
    expect(alert).not.toHaveBeenCalled()
    expect(savedSlot(1).dbMeta.get().name).toBe('Database 1')
    expect(savedSlot(1).discs.size).toBe(0)
  }
)

function paste() {
  return screen.getByRole('textbox')
}

it('reports a full browser storage instead of a changed database', {
  timeout: 30000,
}, async () => {
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
  settings()
  const button = await openUpload(1)
  const write = Storage.prototype.setItem
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
    this: Storage,
    key,
    value
  ) {
    if (key === 'zzz_extraDatabase_1') throw Error('Storage full')
    write.call(this, key, value)
  })
  fireEvent.click(button)
  await waitFor(() => expect(alert).toHaveBeenCalled(), slowWait)
  expect(alert.mock.calls).toEqual([
    ['Could not save this inventory. Check browser storage, then try again.'],
  ])
  expect(screen.getByText('import.json')).toBeTruthy()
  await waitFor(() => expect(button.disabled).toBe(false))
  expect(savedSlot(1).discs.size).toBe(0)
})

describe('in a tab that is older than the saved data', () => {
  /** Opens Settings as a separate tab. Returns what a newer one then saves. */
  async function openOlderTab() {
    for (const slot of [1, 2] as const) {
      const db = new ZzzDatabase(
        slot,
        slot === 1 ? new DBLocalStorage(localStorage) : new SandboxStorage()
      )
      db.dbMeta.set({ name: `Inventory ${slot}` })
      db.discs.new(disc)
      await db.toExtraLocalDB()
      const summary = { date: 1000, numChar: 0, numDiscs: 0, numWengines: 0 }
      localStorage.setItem(
        `zzz_extraDatabaseCopy_${slot}`,
        `${JSON.stringify(summary)}\n`
      )
    }
    vi.resetModules()
    const { loadBackupCodec } = await import('@genshin-optimizer/common/util')
    await loadBackupCodec()
    const tab = await import('@genshin-optimizer/zzz/db-ui')
    const { DatabaseCard } = await import('@genshin-optimizer/zzz/ui/settings')
    const Outdated = () => tab.useOutdated() && 'This tab is outdated'
    render(
      <I18nextProvider i18n={i18n}>
        <ThemeProvider theme={theme}>
          <tab.DatabaseProvider>
            <tab.LiveImportProvider>
              <DatabaseCard />
              <Outdated />
            </tab.LiveImportProvider>
          </tab.DatabaseProvider>
        </ThemeProvider>
      </I18nextProvider>
    )
    return () => {
      const slot = { ...ZzzDatabase.loadBackup(2), zzz_db_ver: '10' }
      localStorage.setItem('zzz_db_ver', '10')
      localStorage.setItem('zzz_extraDatabase_2', JSON.stringify(slot))
    }
  }

  function rename(from: string) {
    const name = screen.getByDisplayValue(from)
    fireEvent.change(name, { target: { value: 'Renamed' } })
    fireEvent.blur(name)
  }
  it.each<[string, () => unknown]>([
    ['renaming the active database', () => rename('Inventory 1')],
    ['renaming the other database', () => rename('Inventory 2')],
    ...[
      'Clipboard',
      'Upload',
      'Download',
      'Delete',
      'Restore',
      'Delete copy',
    ].map((label): [string, () => unknown] => [
      `${label} on the other database`,
      () => fireEvent.click(screen.getAllByText(label)[1]),
    ]),
    ['Swap', () => fireEvent.click(screen.getAllByText('Swap')[0])],
  ])('only reports the update after %s', async (_, use) => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const update = await openOlderTab()
    update()
    const before = { ...localStorage }
    const errors: unknown[] = []
    const onError = (event: ErrorEvent) => errors.push(event.error)
    window.addEventListener('error', onError)
    onTestFinished(() => window.removeEventListener('error', onError))
    await act(async () => {
      use()
    })
    expect(await screen.findByText('This tab is outdated')).toBeTruthy()
    expect(errors).toEqual([])
    expect(alert).not.toHaveBeenCalled()
    expect({ ...localStorage }).toEqual(before)
    expect(screen.getByDisplayValue('Inventory 1')).toBeTruthy()
    expect(screen.getByDisplayValue('Inventory 2')).toBeTruthy()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('disables everything that it would refuse', async () => {
    vi.stubEnv('NX_SHOW_DEV_COMPONENTS', 'true')
    onTestFinished(() => {
      vi.unstubAllEnvs()
    })
    localStorage.setItem(
      'zzz_liveImport',
      JSON.stringify({
        slot: 1,
        accountId: 'Europe:10000001',
        runId: 'run',
        captureSession: 1,
        seq: 1,
      })
    )
    localStorage.setItem('zzz_liveImport_ids', '{}')
    localStorage.setItem('zzzLiveImportBackup_1', '"original"')
    const update = await openOlderTab()
    const names = screen.getAllByDisplayValue(/^Inventory [12]$/)
    const controls = () =>
      [...document.querySelectorAll('button, [role="button"], input')].filter(
        (control) =>
          !control.matches(':disabled, [aria-disabled="true"]') &&
          control.getAttribute('type') !== 'file'
      )
    const button = (label: string, index = 0) =>
      screen.getAllByText(label)[index].closest('button, [role="button"]')!
    expect(controls()).toEqual(
      expect.arrayContaining([
        ...names,
        ...[
          'Swap',
          'Unlink',
          'Upload',
          'Delete',
          'Add Dev Data',
          'Restore',
          'Delete copy',
        ].map((label) => button(label)),
        button('Download pre-sync backup'),
      ])
    )
    update()
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(screen.getByText('This tab is outdated')).toBeTruthy()
    // This tab still holds the active inventory, so it can hand out a copy.
    expect(controls()).toEqual([button('Clipboard'), button('Download')])
  })

  it('does not blame the storage when an upload fails after the update', async () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const update = await openOlderTab()
    const button = await openUpload(1)
    const { setItem } = Storage.prototype
    const full = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(function (this: Storage, key, value) {
        if (value.includes('Uploaded')) {
          full.mockRestore()
          update()
          throw new DOMException('Storage full', 'QuotaExceededError')
        }
        setItem.call(this, key, value)
      })
    fireEvent.click(button)
    expect(await screen.findByText('This tab is outdated')).toBeTruthy()
    await waitFor(() => expect(button.disabled).toBe(false), slowWait)
    expect(alert).not.toHaveBeenCalled()
  })

  it('does not blame another change when an upload is refused', async () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const update = await openOlderTab()
    await openUpload(1)
    const button = screen.getByText('Update Database').closest('button')!
    await waitFor(() => expect(button.disabled).toBe(false), slowWait)
    update()
    const before = { ...localStorage }
    fireEvent.click(button)
    expect(await screen.findByText('This tab is outdated')).toBeTruthy()
    await waitFor(() => expect(button.disabled).toBe(false), slowWait)
    expect(alert).not.toHaveBeenCalled()
    expect({ ...localStorage }).toEqual(before)
  })
})
