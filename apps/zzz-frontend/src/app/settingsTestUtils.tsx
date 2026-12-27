import {
  DBLocalStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  DatabaseProvider,
  LiveImportProvider,
} from '@genshin-optimizer/zzz/db-ui'
import { theme } from '@genshin-optimizer/zzz/theme'
import { DatabaseCard } from '@genshin-optimizer/zzz/ui/settings'
import { ThemeProvider } from '@mui/material'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { beforeAll, expect, vi } from 'vitest'
import common from '../../../../libs/common/localization/assets/locales/en/common.json'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import page_settings from '../../../../libs/zzz/localization/assets/locales/en/page_settings.json'

export const i18n = createInstance()
beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    resources: { en: { common, charNames_gen, page_settings } },
  })
})

export function settings() {
  return render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <DatabaseProvider>
          <LiveImportProvider>
            <DatabaseCard />
          </LiveImportProvider>
        </DatabaseProvider>
      </ThemeProvider>
    </I18nextProvider>
  )
}

export const disc = {
  setKey: 'FangedMetal',
  rarity: 'S',
  level: 0,
  slotKey: '1',
  mainStatKey: 'hp',
  substats: [] as [],
  location: '',
  lock: false,
  trash: false,
} as const

/** Opens a file with one disc, or with what `fill` adds. */
export async function openUpload(
  slot: number,
  fill = (source: ZzzDatabase): unknown => source.discs.new(disc)
) {
  fireEvent.click(screen.getAllByText('Upload')[slot - 1])
  await screen.findByRole('textbox')
  const source = new ZzzDatabase(1, new SandboxStorage())
  source.dbMeta.set({ name: 'Uploaded' })
  fill(source)
  fireEvent.change(document.querySelector('input[type=file]')!, {
    target: {
      files: [new File([JSON.stringify(source.exportZOOD())], 'import.json')],
    },
  })
  const button = screen.getByText('Update Database').closest('button')!
  await waitFor(() => expect(button.disabled).toBe(false))
  return button
}

/** Makes writes of this entry throw. */
export function rejectWrites(
  rejected: string,
  error: Error = new DOMException('Storage full', 'QuotaExceededError')
) {
  const { setItem } = Storage.prototype
  return vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
    this: Storage,
    key,
    value
  ) {
    if (key === rejected) throw error
    setItem.call(this, key, value)
  })
}

// The storage event can arrive before or after the save notices the change.
export function changeRevision(event = true) {
  localStorage.setItem('zzz_databaseRevision', 'other')
  if (event) otherTabEvent('zzz_databaseRevision')
}

export function otherTabEvent(key: string) {
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key }))
  })
}

export function savedSlot(slot: 1 | 2) {
  return new ZzzDatabase(
    slot,
    String(slot) === (localStorage.getItem('zzz_dbIndex') ?? '1')
      ? new DBLocalStorage(localStorage)
      : new SandboxStorage(ZzzDatabase.loadBackup(slot))
  )
}

export function stubLiveImport({ enabled }: { enabled: boolean }) {
  vi.stubGlobal('origin', 'http://localhost:4200')
  vi.stubGlobal(
    'WebSocket',
    class {
      close() {}
    }
  )
  if (enabled) localStorage.setItem('zzzLiveImportEnabled', 'true')
}

export const linked = (slot: number) =>
  JSON.stringify({
    slot,
    accountId: 'europe:1',
    runId: 'run',
    captureSession: 1,
    seq: 1,
    ids: {},
  })
