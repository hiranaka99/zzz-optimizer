import { createTestDBStorage } from '@genshin-optimizer/common/database'
import { type OptConfig, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import PageOptimize from '@genshin-optimizer/zzz/page-optimize'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import wengineNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/wengineNames_gen.json'
import header from '../../../../libs/zzz/localization/assets/locales/en/header.json'
import page_optimize from '../../../../libs/zzz/localization/assets/locales/en/page_optimize.json'
import page_wengine from '../../../../libs/zzz/localization/assets/locales/en/page_wengine.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'

export function setupAnby(filters: Partial<OptConfig>) {
  const database = new ZzzDatabase(1, createTestDBStorage('zzz'))
  database.dbMeta.set({ optCharKey: 'Anby' })
  database.chars.getOrCreate('Anby')
  database.teams.getOrCreate('Anby')
  const configId = database.optConfigs.new({
    wEngineTypes: ['stun'],
    ...filters,
  })
  database.teams.setTeammateOptConfigId('Anby', 'Anby', configId)
  return { database, configId }
}

export function targetTurboVolt(database: ZzzDatabase) {
  database.teams.setFrame0('Anby', {
    ref: { sheet: 'Anby', name: 'BasicAttackTurboVolt_0', dim: 'standardDmg' },
  })
}

export async function renderOptimize(
  database: ZzzDatabase,
  openBuilds = true,
  testTheme = theme
) {
  if (typeof ResizeObserver === 'undefined')
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    )
  const i18n = createInstance()
  await i18n.init({
    lng: 'en',
    resources: {
      en: { header, page_optimize, page_wengine, ui, wengineNames_gen },
    },
  })
  const view = render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <ThemeProvider theme={testTheme}>
          <DatabaseContext.Provider
            value={{ database, databases: [database], setDatabase: () => {} }}
          >
            <PageOptimize />
          </DatabaseContext.Provider>
        </ThemeProvider>
      </MemoryRouter>
    </I18nextProvider>
  )
  const builds = await screen.findByRole('tab', { name: 'Optimize & Builds' })
  if (openBuilds) await openBuildsTab(builds)
  return view
}

export async function openBuildsTab(tab: HTMLElement) {
  fireEvent.click(tab)
  // The first visit imports the Optimize panel before its controls can render.
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  await screen.findByText('Disc Filter Config')
}
