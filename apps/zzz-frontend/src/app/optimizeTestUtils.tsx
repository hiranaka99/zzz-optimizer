import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import {
  allDiscSlotKeys,
  type DiscSlotKey,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  type ICachedDisc,
  initialWengine,
  loadLiveImport,
  type OptConfig,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import initial from '@genshin-optimizer/zzz/db/liveImport/examples/01-initial-connection.json'
import {
  DatabaseContext,
  LiveImportProvider,
} from '@genshin-optimizer/zzz/db-ui'
import { i18n as formulaI18n } from '@genshin-optimizer/zzz/i18n'
import PageOptimize from '@genshin-optimizer/zzz/page-optimize'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import {
  act,
  fireEvent,
  type RenderResult,
  render,
  screen,
  within,
} from '@testing-library/react'
import { createInstance } from 'i18next'
import { type ReactNode, Suspense } from 'react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import { expect, onTestFinished, vi } from 'vitest'
import char_Anby_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/char_Anby_gen.json'
import char_Aria_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/char_Aria_gen.json'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import discNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/discNames_gen.json'
import wengineNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/wengineNames_gen.json'
import char_Aria from '../../../../libs/zzz/localization/assets/locales/en/char_Aria.json'
import char_Remielle from '../../../../libs/zzz/localization/assets/locales/en/char_Remielle.json'
import char_Sunbringer from '../../../../libs/zzz/localization/assets/locales/en/char_Sunbringer.json'
import char_Sunna from '../../../../libs/zzz/localization/assets/locales/en/char_Sunna.json'
import disc from '../../../../libs/zzz/localization/assets/locales/en/disc.json'
import disc_WhiteWaterBallad from '../../../../libs/zzz/localization/assets/locales/en/disc_WhiteWaterBallad.json'
import header from '../../../../libs/zzz/localization/assets/locales/en/header.json'
import page_characters from '../../../../libs/zzz/localization/assets/locales/en/page_characters.json'
import page_optimize from '../../../../libs/zzz/localization/assets/locales/en/page_optimize.json'
import page_wengine from '../../../../libs/zzz/localization/assets/locales/en/page_wengine.json'
import sheet from '../../../../libs/zzz/localization/assets/locales/en/sheet.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'
import upgrades from '../../../../libs/zzz/localization/assets/locales/en/upgrades.json'
import wengine_CannonRotor from '../../../../libs/zzz/localization/assets/locales/en/wengine_CannonRotor.json'
import wengine_JoyauDore from '../../../../libs/zzz/localization/assets/locales/en/wengine_JoyauDore.json'
import wengine_OdeOfResurrectedWings from '../../../../libs/zzz/localization/assets/locales/en/wengine_OdeOfResurrectedWings.json'

// Same squad and slot 1 comparison as the ordinary Luminize solver regression.
export function setupRemielle() {
  const storage = createTestSandboxStorage()
  const database = new ZzzDatabase(1, storage)
  const key = 'Remielle'
  database.dbMeta.set({ optCharKey: key })
  for (const member of [key, 'Jane', 'Yanagi'] as const)
    database.chars.getOrCreate(member)
  database.teams.getOrCreate(key)
  database.teams.setTeammate(key, 'Jane', 0)
  database.teams.setTeammate(key, 'Yanagi', 1)
  const configId = database.optConfigs.new({ levelLow: 0, maxBuildsToShow: 2 })
  database.teams.setTeammateOptConfigId(key, key, configId)
  database.wengines.new({
    ...initialWengine('OdeOfResurrectedWings'),
    location: key,
  })
  const addDisc = (slotKey: DiscSlotKey, stat: 'atk' | 'def' | 'pen') =>
    database.discs.new({
      slotKey,
      setKey: slotKey === '5' || slotKey === '6' ? 'SwingJazz' : 'AstralVoice',
      rarity: 'S',
      mainStatKey: discSlotToMainStatKeys[slotKey][0],
      level: 0,
      substats: [
        { key: stat, upgrades: 1 },
        { key: 'crit_', upgrades: 1 },
        { key: 'crit_dmg_', upgrades: 1 },
      ],
      location: stat === 'atk' ? '' : key,
      lock: false,
      trash: false,
    })
  for (const slot of allDiscSlotKeys)
    addDisc(slot, slot === '1' ? 'def' : 'pen')
  return { database, storage, atkDisc: addDisc('1', 'atk') }
}

export function setupAnby(filters: Partial<OptConfig>) {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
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
  database.teams.setTargetHit('Anby', {
    sheet: 'Anby',
    name: 'BasicAttackTurboVolt_0',
    dim: 'standardDmg',
  })
}

/** Adds an S-Rank disc that nobody wears, by default at Lv. 0 with four substats. */
export const addDisc = (
  database: ZzzDatabase,
  slotKey: DiscSlotKey,
  change: Partial<ICachedDisc> = {}
) =>
  database.discs.new({
    slotKey,
    setKey: 'SwingJazz',
    rarity: 'S',
    mainStatKey: discSlotToMainStatKeys[slotKey][0],
    level: 0,
    substats: [
      { key: 'crit_', upgrades: 1 },
      { key: 'crit_dmg_', upgrades: 1 },
      { key: 'pen', upgrades: 1 },
      { key: 'anomProf', upgrades: 1 },
    ],
    location: '',
    lock: false,
    trash: false,
    ...change,
  })

/** Links the inventory to a game without any gear, until the test ends. */
export async function linkEmptyInventory(database: ZzzDatabase) {
  vi.stubGlobal('origin', 'http://localhost:4200')
  vi.stubGlobal(
    'WebSocket',
    class {
      close() {}
    }
  )
  localStorage.setItem('zzzLiveImportEnabled', 'true')
  onTestFinished(() => localStorage.removeItem('zzzLiveImportEnabled'))
  await loadLiveImport()
  const empty = {
    ...initial.steps.at(-1)!.message,
    agents: [],
    discs: [],
    wengines: [],
  }
  const review = database.liveImport.preview(empty)
  if (typeof review === 'string') throw Error(review)
  expect(database.liveImport.apply(empty, review)).toBe('applied')
}

/** The upgrade candidates are done. A busy machine can need more than the default second. */
export const upgradesChecked = (text: RegExp) =>
  screen.findByText(text, undefined, { timeout: 30000 })

/** The texts of the upgrade candidates, in order */
export const upgradeRows = () =>
  within(screen.getByRole('list', { name: 'Discs by average gain' }))
    .getAllByRole('listitem')
    .map((row) => row.textContent!)

/** A theme that calls `renderCard` whenever the header of a gear card renders */
export function trackCards(renderCard: () => void): typeof theme {
  return {
    ...theme,
    components: {
      ...theme.components,
      MuiCardHeader: {
        styleOverrides: {
          root: ({ ownerState }) => {
            if (ownerState.avatar) renderCard()
            return {}
          },
        },
      },
    },
  }
}

/** The providers of the app for a page with calculations, and its texts. */
export async function testApp(testTheme = theme) {
  if (typeof ResizeObserver === 'undefined')
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    )
  // The enemy picker asks a host for the current enemies. Without a stub of its
  // own, a spec can't reach it.
  if (!vi.isMockFunction(globalThis.fetch))
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))
    )
  const i18n = createInstance()
  // Ability hit parameters are looked up outside React by the formula labels.
  formulaI18n.addResourceBundle('en', 'char_Anby_gen', char_Anby_gen)
  formulaI18n.addResourceBundle('en', 'char_Aria_gen', char_Aria_gen)
  await i18n.init({
    lng: 'en',
    interpolation: { escapeValue: false },
    resources: {
      en: {
        header,
        page_characters,
        page_wengine,
        ui,
        upgrades,
        page_optimize,
        disc,
        discNames_gen,
        wengineNames_gen,
        charNames_gen,
        char_Anby_gen,
        char_Aria_gen,
        char_Aria,
        char_Remielle,
        char_Sunbringer,
        char_Sunna,
        equipment: {
          disc_WhiteWaterBallad,
          wengine_CannonRotor,
          wengine_JoyauDore,
          wengine_OdeOfResurrectedWings,
        },
        sheet,
      },
    },
  })
  return (database: ZzzDatabase, page: ReactNode, address = '/') => (
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[address]}>
        <ThemeProvider theme={testTheme}>
          <DatabaseContext.Provider
            value={{ database, databases: [database], setDatabase: () => {} }}
          >
            <LiveImportProvider>
              {/* As in the app, where a loading sheet hides the page. */}
              <Suspense fallback={null}>{page}</Suspense>
            </LiveImportProvider>
          </DatabaseContext.Provider>
        </ThemeProvider>
      </MemoryRouter>
    </I18nextProvider>
  )
}

export async function renderOptimize(
  database: ZzzDatabase,
  openBuilds = true,
  testTheme = theme
): Promise<RenderResult & { switchDatabase: (next: ZzzDatabase) => void }> {
  const app = await testApp(testTheme)
  const page = (database: ZzzDatabase) => app(database, <PageOptimize />)
  const view = render(page(database))
  // Cold team sheets can suspend the whole page beyond the default 1s wait.
  const builds = await screen.findByRole(
    'tab',
    { name: 'Optimize & Builds' },
    { timeout: 10000 }
  )
  if (openBuilds) await openBuildsTab(builds)
  return {
    ...view,
    switchDatabase: (next: ZzzDatabase) => view.rerender(page(next)),
  }
}

/** The one status with a message. Live regions stay mounted while empty. */
export function currentStatus() {
  const messages = screen
    .getAllByRole('status')
    .filter((status) => status.textContent)
  if (messages.length !== 1)
    throw new Error(
      `expected one status, got ${JSON.stringify(messages.map((message) => message.textContent))}`
    )
  return messages[0]
}

export async function openBuildsTab(tab: HTMLElement) {
  fireEvent.click(tab)
  // The first visit imports the Optimize panel before its controls can render.
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  await screen.findByRole('button', { name: 'Disc filters' })
}
