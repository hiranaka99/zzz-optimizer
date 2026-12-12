import {
  DBLocalStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import { LocalStorageUsageCard } from '@genshin-optimizer/common/react-util'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseProvider } from '@genshin-optimizer/zzz/db-ui'
import { theme } from '@genshin-optimizer/zzz/theme'
import { DatabaseCard } from '@genshin-optimizer/zzz/ui'
import { ThemeProvider } from '@mui/material'
import { fireEvent, render, screen } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import page_settings from '../../../../libs/zzz/localization/assets/locales/en/page_settings.json'

const i18n = createInstance()
beforeAll(async () => {
  await i18n.init({ lng: 'en', resources: { en: { page_settings } } })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
})

it('measures UTF-8 storage after render without allocating a Blob per entry', async () => {
  localStorage.setItem('zzz_dbMeta', '🎵'.repeat(262144))
  const blob = vi.fn(Blob)
  vi.stubGlobal('Blob', blob)
  const reads = vi.spyOn(Storage.prototype, 'getItem')
  render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <LocalStorageUsageCard />
      </ThemeProvider>
    </I18nextProvider>
  )
  expect(reads).not.toHaveBeenCalledWith('zzz_dbMeta')
  expect(await screen.findByText('1.00MB')).toBeTruthy()
  expect(blob).not.toHaveBeenCalled()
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

it('flushes the live backup on Settings access and opens only the inactive slot being renamed', () => {
  const active = new ZzzDatabase(1, new DBLocalStorage(localStorage))
  active.dbMeta.set({ name: 'Active' })
  for (const slot of [2, 3, 4] as const) {
    const db = new ZzzDatabase(slot, new SandboxStorage())
    db.dbMeta.set({ name: `Saved ${slot}` })
    db.toExtraLocalDB()
  }
  const reads = vi.spyOn(Storage.prototype, 'getItem')
  const view = settings()
  expect(localStorage.getItem('zzz_extraDatabase_1')).toBeTruthy()
  const name = screen.getByDisplayValue('Saved 2')
  expect(reads).not.toHaveBeenCalledWith('zzz_extraDatabase_2')
  fireEvent.change(name, { target: { value: 'Renamed' } })
  fireEvent.blur(name)
  expect(reads).toHaveBeenCalledWith('zzz_extraDatabase_2')
  expect(reads).not.toHaveBeenCalledWith('zzz_extraDatabase_3')
  expect(reads).not.toHaveBeenCalledWith('zzz_extraDatabase_4')
  view.unmount()
  settings()
  expect(screen.getByDisplayValue('Renamed')).toBeTruthy()
})
