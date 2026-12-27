import type { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { theme } from '@genshin-optimizer/zzz/theme'
import { DiscInventory } from '@genshin-optimizer/zzz/ui/disc'
import { ThemeProvider } from '@mui/material'
import { screen } from '@testing-library/react'
import { createInstance } from 'i18next'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { beforeAll } from 'vitest'
import discNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/discNames_gen.json'
import wengine_MagneticStormCharlie_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/wengine_MagneticStormCharlie_gen.json'
import wengineNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/wengineNames_gen.json'
import disc from '../../../../libs/zzz/localization/assets/locales/en/disc.json'
import page_wengine from '../../../../libs/zzz/localization/assets/locales/en/page_wengine.json'
import statKey_gen from '../../../../libs/zzz/localization/assets/locales/en/statKey_gen.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'
import { testDatabaseContext } from '../../../../tools/testing/testDatabaseContext'

export const i18n = createInstance()
beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    resources: {
      en: {
        disc,
        discNames_gen,
        statKey_gen,
        ui,
        page_wengine,
        wengineNames_gen,
        wengine_MagneticStormCharlie_gen,
      },
    },
  })
})

export function page(
  database: ZzzDatabase,
  children: ReactNode = <DiscInventory onEdit={() => {}} />,
  translations = i18n
) {
  return (
    <I18nextProvider i18n={translations}>
      <ThemeProvider theme={theme}>
        <DatabaseContext.Provider value={testDatabaseContext(database)}>
          {children}
        </DatabaseContext.Provider>
      </ThemeProvider>
    </I18nextProvider>
  )
}

export function inventoryGrid() {
  const grid = screen.getByRole('list')
  const card = (position: number) =>
    grid.querySelector<HTMLElement>(
      `[aria-posinset="${position}"][aria-setsize="100"]`
    )
  return { grid, card }
}

export const rowPitch = (grid: HTMLElement) =>
  Number.parseFloat(grid.style.gridAutoRows) + Number.parseFloat(grid.style.gap)
