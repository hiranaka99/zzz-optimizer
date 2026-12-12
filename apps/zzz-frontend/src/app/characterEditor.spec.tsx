import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import PageCharacter from '@genshin-optimizer/zzz/page-characters'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { fireEvent, render, screen, within } from '@testing-library/react'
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
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
  await i18n.init({
    lng: 'en',
    resources: {
      en: {
        charNames_gen,
        disc,
        discNames_gen,
        page_characters,
        page_wengine,
        ui,
        wengineNames_gen,
      },
    },
  })
})
afterAll(() => vi.unstubAllGlobals())

function roster(database: ZzzDatabase) {
  return render(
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
}

async function openEditor() {
  fireEvent.click(
    await screen.findByRole('button', { name: /Soldier 0 - Anby/ })
  )
  await screen.findByRole(
    'button',
    { name: 'Delete Character' },
    { timeout: 60000 }
  )
}

it('saves skill changes locally before Done and retains them on reopening', async () => {
  const storage = createTestSandboxStorage()
  const database = new ZzzDatabase(1, storage)
  database.chars.getOrCreate('Soldier0Anby')
  const view = roster(database)
  await openEditor()
  expect(
    screen.getByText('Changes save automatically to this local database.')
  ).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Basic Lv. 1' }))
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Basic Lv. 2' }))
  expect(new ZzzDatabase(1, storage).chars.get('Soldier0Anby')?.basic).toBe(2)
  fireEvent.click(screen.getByRole('button', { name: 'Done' }))
  expect(screen.queryByRole('button', { name: 'Delete Character' })).toBeNull()
  view.unmount()
  roster(new ZzzDatabase(1, storage))
  await openEditor()
  expect(screen.getByRole('button', { name: 'Basic Lv. 2' })).toBeTruthy()
}, 70000)

it('lets the keyboard enter a skill menu and dismiss just that menu', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.chars.getOrCreate('Soldier0Anby')
  roster(database)
  await openEditor()
  const skill = screen.getByRole('button', { name: 'Basic Lv. 1' })
  fireEvent.click(skill)
  const menu = await screen.findByRole('menu')
  expect(menu.contains(document.activeElement)).toBe(true)
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  expect(document.activeElement).toBe(skill)
  expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy()
}, 70000)

it('opens W-Engine selection from the labeled empty slot and equips the chosen item', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.chars.getOrCreate('Soldier0Anby')
  const id = database.wengines.new(initialWengine('LunarPleniluna'))
  roster(database)
  await openEditor()
  const choose = screen.getByRole('button', { name: 'Choose a W-Engine' })
  expect(choose.textContent).toContain('Choose a W-Engine')
  fireEvent.click(choose)
  await screen.findByRole('dialog', { name: 'Swap W-Engine' })
  fireEvent.click(await screen.findByText(wengineNames_gen.LunarPleniluna))
  expect(database.chars.get('Soldier0Anby')?.equippedWengine).toBe(id)
}, 70000)

it('names every empty Drive Disc slot and offers only discs for the chosen slot', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.chars.getOrCreate('Soldier0Anby')
  for (const slotKey of ['4', '6'] as const) {
    database.discs.set(`spare${slotKey}`, {
      setKey: 'AstralVoice',
      rarity: 'S',
      slotKey,
      mainStatKey: 'hp_',
      level: 0,
      substats: [
        { key: 'atk_', upgrades: 1 },
        { key: 'def_', upgrades: 1 },
        { key: 'crit_', upgrades: 1 },
      ],
      location: '',
      lock: false,
      trash: false,
    })
  }
  roster(database)
  await openEditor()
  for (const slot of allDiscSlotKeys) {
    const name = `Choose a Drive Disc for slot ${slot}`
    expect(screen.getByRole('button', { name }).textContent).toContain(name)
  }
  fireEvent.click(
    screen.getByRole('button', { name: 'Choose a Drive Disc for slot 4' })
  )
  const picker = within(
    await screen.findByRole('dialog', {
      name: 'Choose a Drive Disc for slot 4',
    })
  )
  expect(
    picker.queryByRole('button', { name: /\[6\] Astral Voice/ })
  ).toBeNull()
  fireEvent.click(
    await picker.findByRole('button', { name: /\[4\] Astral Voice/ })
  )
  expect(database.chars.get('Soldier0Anby')?.equippedDiscs).toMatchObject({
    4: 'spare4',
    6: '',
  })
  expect(
    screen.getByRole('button', { name: 'Swap Drive Disc in slot 4' })
  ).toBeTruthy()
}, 70000)

it('groups all skill controls with their current levels for a long agent name', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.chars.getOrCreate('Soldier0Anby')
  roster(database)
  await openEditor()
  const skills = within(screen.getByRole('group', { name: 'Skills' }))
  for (const name of [
    'Basic Lv. 1',
    'Dodge Lv. 1',
    'Assist Lv. 1',
    'Special Lv. 1',
    'Chain Lv. 1',
    'Core Lv. 6',
  ]) {
    expect(skills.getByRole('button', { name })).toBeTruthy()
  }
}, 70000)
