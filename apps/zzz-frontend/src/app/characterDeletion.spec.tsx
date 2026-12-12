import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import PageCharacter from '@genshin-optimizer/zzz/page-characters'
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
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import discNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/discNames_gen.json'
import wengineNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/wengineNames_gen.json'
import disc from '../../../../libs/zzz/localization/assets/locales/en/disc.json'
import page_characters from '../../../../libs/zzz/localization/assets/locales/en/page_characters.json'
import page_wengine from '../../../../libs/zzz/localization/assets/locales/en/page_wengine.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'

const i18n = createInstance()
beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    interpolation: { escapeValue: false },
    resources: {
      en: {
        charNames_gen,
        discNames_gen,
        wengineNames_gen,
        disc,
        page_characters,
        page_wengine,
        ui,
      },
    },
  })
})

function equip(database: ZzzDatabase, location: 'OrphieMagus' | 'Anby') {
  database.chars.getOrCreate(location)
  const engineId = database.wengines.new({
    ...initialWengine('TheBrimstone'),
    location,
  })
  const discId = database.discs.new({
    setKey: 'AstralVoice',
    rarity: 'S',
    slotKey: '4',
    mainStatKey: 'hp_',
    level: 0,
    substats: [
      { key: 'atk_', upgrades: 1 },
      { key: 'def_', upgrades: 1 },
      { key: 'crit_', upgrades: 1 },
    ],
    location,
    lock: true,
    trash: false,
  })
  return { engineId, discId }
}

async function openDeletion(database: ZzzDatabase) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(
        private callback: (entries: { isIntersecting: boolean }[]) => void
      ) {}
      observe() {
        this.callback([{ isIntersecting: true }])
      }
      disconnect() {}
    }
  )
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <DatabaseContext.Provider
          value={{ database, databases: [database], setDatabase: () => {} }}
        >
          <MemoryRouter initialEntries={['/characters']}>
            <PageCharacter />
          </MemoryRouter>
        </DatabaseContext.Provider>
      </ThemeProvider>
    </I18nextProvider>
  )
  const card = screen.getByRole('button', { name: /Orphie & Magus/ })
  await act(async () => card.focus())
  fireEvent.click(card)
  const trigger = await screen.findByRole(
    'button',
    { name: 'Delete Character' },
    { timeout: 60000 }
  )
  await act(async () => trigger.focus())
  await act(async () => {
    fireEvent.click(trigger)
  })
  const dialog = screen.getByRole('alertdialog', {
    name: 'Delete Orphie & Magus?',
    description:
      /from your roster.*W-Engine and Drive Discs will be unequipped and kept in your inventory/,
  })
  return { trigger, dialog }
}

it.each(['Cancel', 'Escape'])(
  'explains deletion and lets %s return to the equipped agent',
  async (action) => {
    const storage = createTestSandboxStorage()
    const database = new ZzzDatabase(1, storage)
    const { engineId, discId } = equip(database, 'OrphieMagus')
    const agent = database.chars.get('OrphieMagus')
    const { trigger, dialog } = await openDeletion(database)
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
    expect(document.activeElement).toBe(cancel)
    await act(async () => {
      if (action === 'Cancel') fireEvent.click(cancel)
      else {
        trigger.focus()
        expect(document.activeElement).not.toBe(trigger)
        const confirm = within(dialog).getByRole('button', { name: 'Delete' })
        confirm.focus()
        fireEvent.keyDown(confirm, { key: 'Escape' })
      }
    })
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(document.activeElement).toBe(trigger)
    const saved = new ZzzDatabase(1, storage)
    expect(saved.chars.get('OrphieMagus')).toEqual(agent)
    expect(saved.wengines.get(engineId)?.location).toBe('OrphieMagus')
    expect(saved.discs.get(discId)?.location).toBe('OrphieMagus')
  },
  70000
)

it('focuses Add Character after deleting the last agent and keeps their gear in inventory', async () => {
  const storage = createTestSandboxStorage()
  const database = new ZzzDatabase(1, storage)
  const { engineId, discId } = equip(database, 'OrphieMagus')
  const engine = database.wengines.get(engineId)
  const equippedDisc = database.discs.get(discId)
  const { dialog } = await openDeletion(database)
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
  const add = await screen.findByRole('button', { name: 'Add Character' })
  expect(screen.queryByRole('button', { name: /Orphie & Magus/ })).toBeNull()
  const saved = new ZzzDatabase(1, storage)
  expect(saved.chars.keys).toEqual([])
  expect(saved.wengines.get(engineId)).toEqual({ ...engine, location: '' })
  expect(saved.discs.get(discId)).toEqual({ ...equippedDisc, location: '' })
  expect(document.activeElement).toBe(add)
}, 70000)

it('updates the roster count and leaves another agent and their equipment unchanged', async () => {
  const storage = createTestSandboxStorage()
  const database = new ZzzDatabase(1, storage)
  equip(database, 'OrphieMagus')
  const { engineId, discId } = equip(database, 'Anby')
  const agent = database.chars.get('Anby')
  const engine = database.wengines.get(engineId)
  const equippedDisc = database.discs.get(discId)
  const { dialog } = await openDeletion(database)
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
  const add = await screen.findByRole('button', { name: 'Add Character' })
  expect(document.activeElement).toBe(add)
  expect(screen.getByRole('button', { name: /Anby/ })).toBeTruthy()
  expect(screen.getByText('1', { selector: 'strong' })).toBeTruthy()
  const saved = new ZzzDatabase(1, storage)
  expect(saved.chars.keys).toEqual(['Anby'])
  expect(saved.chars.get('Anby')).toEqual(agent)
  expect(saved.wengines.get(engineId)).toEqual(engine)
  expect(saved.discs.get(discId)).toEqual(equippedDisc)
}, 70000)
