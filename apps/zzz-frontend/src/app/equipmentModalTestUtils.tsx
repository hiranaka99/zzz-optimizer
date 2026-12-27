import type { ICachedDisc, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { theme } from '@genshin-optimizer/zzz/theme'
import { GearMoveProvider } from '@genshin-optimizer/zzz/ui/gear-move'
import { ThemeProvider } from '@mui/material'
import { createInstance } from 'i18next'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { beforeAll } from 'vitest'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import discNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/discNames_gen.json'
import wengineNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/wengineNames_gen.json'
import disc from '../../../../libs/zzz/localization/assets/locales/en/disc.json'
import page_characters from '../../../../libs/zzz/localization/assets/locales/en/page_characters.json'
import page_wengine from '../../../../libs/zzz/localization/assets/locales/en/page_wengine.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'
import { testDatabaseContext } from '../../../../tools/testing/testDatabaseContext'
import { addDisc } from './gearTestUtils'

const i18n = createInstance()
beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    interpolation: {
      escapeValue: false,
      skipOnVariables: false,
    },
    resources: {
      en: {
        disc,
        discNames_gen,
        page_characters,
        page_wengine,
        ui,
        wengineNames_gen,
        charNames_gen,
      },
    },
  })
})

export function page(database: ZzzDatabase, children: ReactNode) {
  return (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <DatabaseContext.Provider value={testDatabaseContext(database)}>
          <GearMoveProvider>{children}</GearMoveProvider>
        </DatabaseContext.Provider>
      </ThemeProvider>
    </I18nextProvider>
  )
}

export function addEditorDisc(
  db: ZzzDatabase,
  id: string,
  change: Partial<ICachedDisc> = {}
) {
  addDisc(db, '4', {
    id,
    setKey: 'AstralVoice',
    substats: [
      { key: 'atk_', upgrades: 1 },
      { key: 'def_', upgrades: 1 },
      { key: 'crit_', upgrades: 1 },
    ],
    ...change,
  })
}
