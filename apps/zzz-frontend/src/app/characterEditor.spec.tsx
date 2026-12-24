import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import {
  initialWengine,
  loadLiveImport,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import initial from '@genshin-optimizer/zzz/db/liveImport/examples/01-initial-connection.json'
import { LiveImportProvider } from '@genshin-optimizer/zzz/db-ui'
import PageCharacter from '@genshin-optimizer/zzz/page-characters'
import { act, fireEvent, screen, within } from '@testing-library/react'
import { onTestFinished, vi } from 'vitest'
import wengineNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/wengineNames_gen.json'
import { renderRoster } from './characterTestUtils'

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
  const view = renderRoster(database)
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
  renderRoster(new ZzzDatabase(1, storage))
  await openEditor()
  expect(screen.getByRole('button', { name: 'Basic Lv. 2' })).toBeTruthy()
}, 70000)

it('protects an Agent’s gear while Live Import locks the inventory', async () => {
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
  const storage = createTestSandboxStorage()
  const database = new ZzzDatabase(1, storage)
  database.chars.getOrCreate('Soldier0Anby')
  const empty = {
    ...initial.steps.at(-1)!.message,
    agents: [],
    discs: [],
    wengines: [],
  }
  const review = database.liveImport.preview(empty)
  if (typeof review === 'string') throw Error(review)
  expect(database.liveImport.apply(empty, review)).toBe('applied')
  const view = renderRoster(database, {
    element: (
      <LiveImportProvider>
        <PageCharacter />
      </LiveImportProvider>
    ),
  })
  await openEditor()
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: 'Delete Character' })
      .disabled
  ).toBe(true)
  const keepGear = () =>
    screen.getByRole<HTMLInputElement>('switch', {
      name: 'Keep this Agent’s gear',
    })
  expect(keepGear().checked).toBe(false)
  expect(keepGear().matches(':disabled')).toBe(false)
  fireEvent.click(keepGear())
  expect(keepGear().checked).toBe(true)
  const saved = () =>
    new ZzzDatabase(1, storage).charMeta.get('Soldier0Anby').keepGear
  expect(saved()).toBe(true)
  fireEvent.click(keepGear())
  expect(keepGear().checked).toBe(false)
  expect(saved()).toBe(false)
  view.unmount()
}, 70000)

it('keeps Escape inside a skill menu with only the current level', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.chars.getOrCreate('Soldier0Anby')
  // Only skill level 1 is available here (libs/zzz/consts/src/common.ts:338–339).
  database.chars.set('Soldier0Anby', { level: 1, promotion: 0 })
  renderRoster(database)
  await openEditor()
  const skill = screen.getByRole('button', { name: 'Basic Lv. 1' })
  await act(async () => skill.focus())
  fireEvent.click(skill)
  const menu = await screen.findByRole('menu')
  expect(menu.contains(document.activeElement)).toBe(true)
  await act(async () => {
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  })
  expect(document.activeElement).toBe(skill)
  expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy()
}, 70000)

it('lets the keyboard enter a skill menu and dismiss just that menu', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.chars.getOrCreate('Soldier0Anby')
  renderRoster(database)
  await openEditor()
  const skill = screen.getByRole('button', { name: 'Basic Lv. 1' })
  fireEvent.click(skill)
  const menu = await screen.findByRole('menu')
  const options = within(menu).getAllByRole('menuitem')
  expect(document.activeElement).toBe(options[1])
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
  expect(document.activeElement).toBe(options[2])
  await act(async () => {
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  })
  expect(document.activeElement).toBe(skill)
  expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy()
}, 70000)

it('opens W-Engine selection from the labeled empty slot and equips the chosen item', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.chars.getOrCreate('Soldier0Anby')
  const id = database.wengines.new(initialWengine('LunarPleniluna'))
  renderRoster(database)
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
  renderRoster(database)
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
  fireEvent.click(screen.getByRole('button', { name: 'Basic Lv. 1' }))
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Basic Lv. 2' }))
  fireEvent.click(
    screen.getByRole('button', { name: 'Swap Drive Disc in slot 4' })
  )
  const unequip = await screen.findByRole('button', { name: 'Unequip Disc' })
  await act(async () => {
    fireEvent.click(unequip)
  })
  expect(database.discs.get('spare4')?.location).toBe('')
  expect(
    screen.getByRole('button', { name: 'Choose a Drive Disc for slot 4' })
  ).toBeTruthy()
}, 70000)

it('groups all skill controls with their current levels for a long agent name', async () => {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.chars.getOrCreate('Soldier0Anby')
  renderRoster(database)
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
