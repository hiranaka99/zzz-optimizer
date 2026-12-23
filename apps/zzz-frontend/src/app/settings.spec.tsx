import {
  DBLocalStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import { LocalStorageUsageCard } from '@genshin-optimizer/common/react-util'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseProvider } from '@genshin-optimizer/zzz/db-ui'
import { theme } from '@genshin-optimizer/zzz/theme'
import { DatabaseCard } from '@genshin-optimizer/zzz/ui/settings'
import { ThemeProvider } from '@mui/material'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import common from '../../../../libs/common/localization/assets/locales/en/common.json'
import page_settings from '../../../../libs/zzz/localization/assets/locales/en/page_settings.json'

const i18n = createInstance()
beforeAll(async () => {
  await i18n.init({ lng: 'en', resources: { en: { common, page_settings } } })
})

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

// On a busy CI worker the upload can outlast the default 1s wait. Keep the test
// timeout longer, so a failed wait reports its own error.
const slowWait = { timeout: 10000 }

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
  restored.importZOOD(JSON.parse(await contents), false, false)
  expect(restored.dbMeta.get().name).toBe('Music 🎵')
  expect(restored.exportZOOD().discs).toEqual(source.exportZOOD().discs)
})

function settings() {
  return render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <DatabaseProvider>
          <DatabaseCard />
        </DatabaseProvider>
      </ThemeProvider>
    </I18nextProvider>
  )
}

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
  act(() => {
    window.dispatchEvent(new Event('pagehide'))
  })
  expect(localStorage.getItem(backup)).toBeNull()
  expect(localStorage.getItem('zzz_databaseRevision')).not.toBe(revision)
  await screen.findByDisplayValue('Database 2')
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
