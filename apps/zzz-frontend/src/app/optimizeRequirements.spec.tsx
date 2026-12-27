import {
  type CharacterKey,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  initialWengine,
  type OptConfig,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import {
  currentStatus,
  openDiscFilters,
  openOptimize,
  optimizeButton,
  renderOptimize,
  setupAnby,
  setupRemielle,
  targetTurboVolt,
} from './optimizeTestUtils'

afterEach(() => vi.unstubAllGlobals())

const allowAny = () =>
  screen.queryByRole('button', { name: 'Allow any set and main stat' })

const requirementTexts = () =>
  within(currentStatus())
    .getAllByRole('listitem')
    .map((item) => item.textContent)

it('widens the disc rules only when that frees a missing slot', async () => {
  const { database, configId } = await openOptimize({
    setFilter4: ['AstralVoice'],
  })
  // Another Agent wears the only slot 6 disc, whatever its main stat.
  expect(screen.getByText(/no eligible Drive Disc in slot 6/i)).toBeTruthy()
  expect(allowAny()).toBeNull()
  act(() => {
    database.optConfigs.set(configId, { slot4: ['atk_'] })
  })
  expect(
    screen.getByText(/no eligible Drive Discs in slots 4, 6/i)
  ).toBeTruthy()
  await act(async () => {
    fireEvent.click(allowAny()!)
  })
  expect(database.optConfigs.get(configId)).toMatchObject({
    setFilter4: [],
    slot4: discSlotToMainStatKeys['4'],
    useEquipped: false,
  })
  expect(screen.getByText(/no eligible Drive Disc in slot 6/i)).toBeTruthy()
  expect(allowAny()).toBeNull()
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Disc filters' })
  )
})

/** Billy wears the only disc in slot 6 and one of the two W-Engines. */
async function openWithBillysGear() {
  const opened = await openOptimize({
    optWengine: true,
    useEquipped: true,
    useEquippedWengine: true,
  })
  const { database } = opened
  act(() => {
    targetTurboVolt(database)
    database.chars.getOrCreate('Billy')
    database.wengines.new({
      ...initialWengine('DemaraBatteryMarkII'),
      location: 'Billy',
    })
  })
  /** Teammates can bring sheets that still have to load. */
  const setTeammate = (teammate: 'Billy' | null) =>
    act(async () => {
      database.teams.setTeammate('Anby', teammate, 0)
      await vi.dynamicImportSettled()
    })
  return { ...opened, setTeammate }
}

it('leaves squad members’ gear out of both filter dialogs and outdates the results when the squad changes', async () => {
  const { setTeammate } = await openWithBillysGear()
  const start = optimizeButton()
  fireEvent.click(start)
  await screen.findByText(/Build 1:/)
  expect(screen.queryByText(/previous search/i)).toBeNull()

  await setTeammate('Billy')
  expect(screen.getByText(/previous search/i)).toBeTruthy()
  expect(start.disabled).toBe(true)

  const closeDialog = async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  }
  await openDiscFilters()
  const discs = within(screen.getByRole('dialog', { name: 'Disc filters' }))
  expect(discs.getByText(/squad members’ discs are always left/)).toBeTruthy()
  expect(discs.getByText('Disc 5').textContent).toBe('Disc 5 1')
  expect(discs.getByText('Disc 6').textContent).toBe('Disc 6 0')
  await setTeammate(null)
  expect(discs.getByText('Disc 6').textContent).toBe('Disc 6 1')
  await closeDialog()
  expect(start.disabled).toBe(false)

  fireEvent.click(
    screen.getByRole('button', { name: 'W-Engine filters and conditionals' })
  )
  const wengines = within(screen.getByRole('dialog'))
  await wengines.findByText('Demara Battery Mark II')
  expect(
    wengines.getByText(/squad members’ W-Engines are always left/)
  ).toBeTruthy()
  const counts = () => [
    wengines.getByRole('button', { name: /^Stun,/ }).textContent,
    wengines
      .getByText('Demara Battery Mark II')
      .closest('.MuiCardHeader-root')
      ?.querySelector('.MuiCardHeader-action')?.textContent,
  ]
  expect(counts()).toEqual(['2', '2'])
  await setTeammate('Billy')
  expect(counts()).toEqual(['1', '1'])
  await closeDialog()
})

it('names squad members’ gear as the reason only for gear that they alone hold back', async () => {
  const { database, configId, setTeammate } = await openWithBillysGear()
  act(() => {
    const free = database.wengines.values.find(({ location }) => !location)!
    database.wengines.remove(free.id)
    database.optConfigs.set(configId, { slot4: ['atk_'] })
  })
  expect(requirementTexts()).toEqual([
    expect.stringMatching(/^No eligible Drive Disc in slot 4 /),
  ])
  await setTeammate('Billy')
  const [wengine, disc, ...rest] = requirementTexts()
  expect(rest).toEqual([])
  expect(wengine).toMatch(/^The only W-Engines .* worn by other squad members/)
  expect(disc).toMatch(/^No eligible Drive Disc in slot 4 /)
  expect(disc).toMatch(/Drive Discs for slot 6 .* worn by other squad members/)
  // Without equipped gear, it isn't the squad that rules them out.
  act(() => {
    database.optConfigs.set(configId, {
      useEquipped: false,
      useEquippedWengine: false,
    })
  })
  expect(requirementTexts()).toEqual([
    expect.stringMatching(/^No eligible W-Engine /),
    expect.stringMatching(/^No eligible Drive Discs in slots 4, 6 /),
  ])
  // Widening the disc rules can't free a disc that the squad holds back.
  act(() => {
    database.optConfigs.set(configId, { useEquipped: true })
  })
  expect(allowAny()).toBeTruthy()
  act(() => {
    database.optConfigs.set(configId, {
      slot4: [...discSlotToMainStatKeys['4']],
    })
  })
  expect(requirementTexts()[1]).toMatch(/^The only Drive Discs for slot 6 /)
  expect(allowAny()).toBeNull()
})

it('names the protected Agents while equipped gear is allowed, and outdates the results when their gear goes', async () => {
  const { database, configId } = await openWithBillysGear()
  const start = optimizeButton()
  const keepGear = (key: CharacterKey, keepGear: boolean) =>
    act(() => {
      database.charMeta.set(key, { keepGear })
    })
  const protectedAgents = () =>
    screen.queryAllByText(/^\d protected agent/).map((text) => text.textContent)
  fireEvent.click(start)
  await screen.findByText(/Build 1:/)
  act(() => {
    database.chars.getOrCreate('Nicole')
  })
  // Anby uses her own gear, Nicole has none and Ellen isn't in the roster.
  for (const key of ['Anby', 'Nicole', 'Ellen'] as const) keepGear(key, true)
  expect(protectedAgents()).toEqual([
    '1 protected agent · Nicole',
    '1 protected agent · Nicole',
  ])
  expect(screen.queryByText(/previous search/i)).toBeNull()

  keepGear('Billy', true)
  expect(protectedAgents()).toEqual([
    '2 protected agents · Billy, Nicole',
    '2 protected agents · Billy, Nicole',
  ])
  expect(screen.getByText(/previous search/i)).toBeTruthy()
  expect(start.disabled).toBe(true)
  fireEvent.click(
    screen.getByRole('button', { name: 'W-Engine filters and conditionals' })
  )
  const stun = () =>
    within(screen.getByRole('dialog')).getByRole('button', { name: /^Stun,/ })
      .textContent
  expect(stun()).toBe('1')
  keepGear('Billy', false)
  expect(stun()).toBe('2')
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(start.disabled).toBe(false)

  const filters = (change: Partial<OptConfig>) =>
    act(() => {
      database.optConfigs.set(configId, change)
    })
  filters({ useEquipped: false })
  expect(protectedAgents()).toHaveLength(1)
  filters({ useEquippedWengine: false })
  expect(protectedAgents()).toEqual([])
  filters({ useEquippedWengine: true, optWengine: false })
  expect(protectedAgents()).toEqual([])
  filters({ optWengine: true })
  expect(protectedAgents()).toHaveLength(1)
  keepGear('Nicole', false)
  expect(protectedAgents()).toEqual([])
})

it('names protected gear as the reason for an empty slot or a missing W-Engine', async () => {
  const { database, configId, setTeammate } = await openWithBillysGear()
  act(() => {
    const free = database.wengines.values.find(({ location }) => !location)!
    database.wengines.remove(free.id)
    database.charMeta.set('Billy', { keepGear: true })
  })
  expect(requirementTexts()).toEqual([
    expect.stringMatching(/^The only W-Engines .* worn by protected agents\./),
    expect.stringMatching(
      /^The only Drive Discs for slot 6 .* worn by protected agents\./
    ),
  ])
  // Widening the disc rules can't free a protected disc.
  act(() => {
    database.optConfigs.set(configId, { slot5: ['def_'] })
  })
  expect(allowAny()).toBeTruthy()
  act(() => {
    database.optConfigs.set(configId, {
      slot5: [...discSlotToMainStatKeys['5']],
    })
  })
  expect(allowAny()).toBeNull()

  // In the squad, his gear stays out whether or not he is protected.
  await setTeammate('Billy')
  expect(requirementTexts()).toEqual([
    expect.stringMatching(/ worn by other squad members\./),
    expect.stringMatching(/ worn by other squad members\./),
  ])
  act(() => {
    const [wengine] = database.wengines.values
    database.wengines.new({ ...wengine, location: 'Nicole' })
    const disc = database.discs.values.find(({ slotKey }) => slotKey === '6')!
    database.discs.new({ ...disc, location: 'Nicole' })
    database.charMeta.set('Nicole', { keepGear: true })
  })
  expect(requirementTexts()).toEqual([
    expect.stringMatching(/ worn by other squad members or protected agents\./),
    expect.stringMatching(/ worn by other squad members or protected agents\./),
  ])

  // Without equipped gear, it isn't the protection that rules them out.
  act(() => {
    database.optConfigs.set(configId, {
      useEquipped: false,
      useEquippedWengine: false,
    })
  })
  expect(requirementTexts()).toEqual([
    expect.stringMatching(/^No eligible W-Engine /),
    expect.stringMatching(/^No eligible Drive Disc in slot 6 /),
  ])
})

it('lists every missing input for an empty inventory and opens the target picker', async () => {
  const { database } = setupAnby({})
  // Phoenix isn't in the squad
  database.teams.setTargetHit('Anby', {
    sheet: 'Phoenix',
    name: 'basicAbloomDmg',
    dim: 'anomalyDmg',
  })
  await renderOptimize(database)
  const requirements = within(currentStatus())
  expect(requirements.getByText(/this target is unavailable/i)).toBeTruthy()
  expect(requirements.getByText(/no W-Engines in your inventory/i)).toBeTruthy()
  expect(
    requirements.getByText(
      /no Drive Discs in your inventory for slots 1, 2, 3, 4, 5, 6/i
    )
  ).toBeTruthy()
  expect(
    requirements
      .getByRole('link', { name: /W-Engine inventory/i })
      .getAttribute('href')
  ).toBe('/wengines')
  expect(
    requirements
      .getByRole('link', { name: /Drive Disc inventory/i })
      .getAttribute('href')
  ).toBe('/discs')
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: 'Optimize' }).disabled
  ).toBe(true)
  fireEvent.click(requirements.getByRole('button', { name: 'Choose target' }))
  expect(
    await screen.findByRole('button', {
      name: /^Unavailable /,
      expanded: true,
    })
  ).toBeTruthy()
})

it('distinguishes missing gear from excluded gear and opens the relevant filters', async () => {
  const { database } = await openOptimize({
    optWengine: true,
    wEngineTypes: ['attack'],
  })
  act(() => {
    database.discs.remove(
      database.discs.values.find((disc) => disc.slotKey === '2')!.id
    )
  })
  const requirements = within(currentStatus())
  expect(
    requirements.getByText(/no Drive Disc in your inventory for slot 2/i)
  ).toBeTruthy()
  expect(
    requirements.getByText(/no eligible Drive Disc in slot 6/i)
  ).toBeTruthy()
  expect(requirements.getByText(/no eligible W-Engine/i)).toBeTruthy()
  expect(
    requirements.queryByRole('link', { name: /W-Engine inventory/i })
  ).toBeNull()
  fireEvent.click(
    requirements.getByRole('button', { name: 'Adjust W-Engine filters' })
  )
  const dialog = within(
    await screen.findByRole('dialog', {
      name: 'W-Engine filters and conditionals',
    })
  )
  fireEvent.click(dialog.getByRole('button', { name: /close/i }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  fireEvent.click(
    requirements.getByRole('button', { name: 'Adjust disc filters' })
  )
  fireEvent.click(
    await screen.findByRole('button', { name: /use equipped discs/i })
  )
  expect(requirements.queryByText(/no eligible Drive Disc/i)).toBeNull()
  expect(
    requirements.getByText(/no Drive Disc in your inventory for slot 2/i)
  ).toBeTruthy()
})

it('explains each missing input and enables Optimize when the last slot is filled', async () => {
  const { database, configId } = await openOptimize()
  expect(optimizeButton().disabled).toBe(true)
  expect(screen.getByRole('button', { name: 'Edit equipment' })).toBeTruthy()
  expect(screen.getByText(/complete the requirements above/i)).toBeTruthy()
  expect(screen.queryByText(/ready to search/i)).toBeNull()
  // The recommended target is enough to search with
  expect(currentStatus().textContent).not.toMatch(/target/i)
  expect(screen.getByText(/equip a W-Engine/i)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Optimize W-Engine' }))
  expect(screen.getByText(/no eligible Drive Disc in slot 6/i)).toBeTruthy()
  expect(optimizeButton().disabled).toBe(true)
  act(() => {
    database.optConfigs.set(configId, { useEquipped: true })
  })
  expect(optimizeButton().disabled).toBe(false)
  expect(screen.queryByText(/no eligible Drive Disc/i)).toBeNull()
  expect(screen.queryByText(/complete the requirements above/i)).toBeNull()
  expect(screen.getByText(/ready to search/i)).toBeTruthy()
})

it('reports an empty set search only on Optimize and clears it when the filters change', async () => {
  const { database, configId } = await openOptimize({
    optWengine: true,
    useEquipped: true,
    setFilter4: ['ChaoticMetal'],
  })
  act(() => targetTurboVolt(database))
  const start = optimizeButton()
  expect(start.disabled).toBe(false)
  expect(screen.queryByText(/no builds match/i)).toBeNull()
  expect(screen.getByText(/ready to search/i)).toBeTruthy()
  fireEvent.click(start)
  expect(await screen.findByText(/no builds match/i)).toBeTruthy()
  expect(screen.getByText('0 builds found')).toBeTruthy()
  expect(screen.queryByText(/ready to search/i)).toBeNull()
  expect(screen.getByText(/allow more disc sets/i)).toBeTruthy()
  expect(screen.queryByText(/widen or remove a stat limit/i)).toBeNull()
  expect(
    screen.getByRole('button', { name: 'Adjust disc filters' })
  ).toBeTruthy()
  expect(start.disabled).toBe(false)
  await act(async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'Allow any set and main stat' })
    )
  })
  expect(database.optConfigs.get(configId)?.setFilter4).toEqual([])
  expect(screen.queryByText(/no builds match/i)).toBeNull()
  expect(screen.queryByText('0 builds found')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Search details' })).toBeNull()
  expect(screen.queryByText(/allow more disc sets/i)).toBeNull()
  expect(screen.getByText(/ready to search/i)).toBeTruthy()
  expect(start.disabled).toBe(false)
})

it('saves a DMG Bonus stat limit and toggles and removes it independently of ATK', async () => {
  const { database, storage } = setupRemielle()
  const view = await renderOptimize(database)
  const button = (name: string) => screen.getByRole('button', { name })
  const select = async (label: string, option: string, current?: string) => {
    fireEvent.click(button(label))
    if (current)
      expect(
        screen.getByRole('menuitemradio', { name: current, checked: true })
      ).toBeTruthy()
    fireEvent.click(
      screen.getByRole(current ? 'menuitemradio' : 'menuitem', { name: option })
    )
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  }
  await select('Add stat limit', 'ATK')
  const atk = screen.getByRole('textbox', { name: 'Minimum ATK' })
  fireEvent.change(atk, { target: { value: '1500' } })
  fireEvent.blur(atk)
  await select('Add stat limit', 'DMG Bonus%')
  const attributePicker = button('DMG Bonus attribute: No attribute')
  await select('DMG Bonus attribute: No attribute', 'Electric', 'No attribute')
  expect(button('DMG Bonus attribute: Electric')).toBe(attributePicker)
  await select('Electric DMG Bonus value type: Final', 'Combat', 'Final')
  const bound = within(
    screen.getAllByRole('group', { name: /Electric DMG Bonus/ })[0]
  )
  fireEvent.click(bound.getByRole('button', { name: 'Max', pressed: false }))
  const bonus = () =>
    screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Maximum Electric DMG Bonus%',
    })
  act(() => bonus().focus())
  fireEvent.change(bonus(), { target: { value: '12.5' } })
  fireEvent.keyDown(bonus(), { key: 'Enter' })
  expect(document.activeElement).toBe(bonus())
  expect(bonus().value).toBe('12.5')
  const toggle = () => button('Enable Electric DMG Bonus limit')
  expect(toggle().getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(toggle())
  expect(toggle().getAttribute('aria-pressed')).toBe('false')
  expect(button('Enable ATK limit').getAttribute('aria-pressed')).toBe('true')

  view.unmount()
  await renderOptimize(new ZzzDatabase(1, storage))
  expect(bonus().value).toBe('12.5')
  expect(button('Electric DMG Bonus value type: Combat')).toBeTruthy()
  expect(toggle().getAttribute('aria-pressed')).toBe('false')
  fireEvent.click(toggle())
  expect(toggle().getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(button('Delete Electric DMG Bonus limit'))
  expect(screen.queryByRole('button', { name: /DMG Bonus/ })).toBeNull()
  expect(screen.getByDisplayValue('1500')).toBe(
    screen.getByRole('textbox', { name: 'Minimum ATK' })
  )
  expect(button('Enable ATK limit').getAttribute('aria-pressed')).toBe('true')
})

it('keeps focus when committing a stat limit and distinguishes empty, current and previous results', async () => {
  const { database, configId } = await openOptimize({
    optWengine: true,
    useEquipped: true,
  })
  act(() => targetTurboVolt(database))
  fireEvent.click(screen.getByRole('button', { name: 'Add stat limit' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'ATK' }))
  const limit = screen.getByRole<HTMLInputElement>('textbox', {
    name: 'Minimum ATK',
  })
  act(() => limit.focus())
  fireEvent.change(limit, { target: { value: '999999' } })
  fireEvent.keyDown(limit, { key: 'Enter' })
  expect(limit.matches(':focus')).toBe(true)
  expect(limit.value).toBe('999999')
  act(() => {
    database.optConfigs.set(configId, ({ statFilters }) => ({
      statFilters: [
        {
          tag: { q: 'hp', qt: 'final' },
          value: 1,
          isMax: false,
          disabled: true,
        },
        ...statFilters,
      ],
    }))
  })

  fireEvent.click(optimizeButton())
  expect(await screen.findByText(/no builds match/i)).toBeTruthy()
  expect(screen.getByText('0 builds found')).toBeTruthy()
  expect(screen.queryByRole('progressbar')).toBeNull()
  // It names the limit that no build can reach, and how close they come.
  expect((await screen.findByText(/best build reaches/i)).textContent).toMatch(
    /ATK of at least 999999: the best build reaches \d+/
  )
  // Deleting a limit that is switched off doesn't outdate the check.
  fireEvent.click(screen.getByRole('button', { name: 'Delete HP limit' }))
  fireEvent.click(screen.getByRole('button', { name: 'Disable the ATK limit' }))
  expect(
    screen
      .getByRole('button', { name: 'Enable ATK limit' })
      .getAttribute('aria-pressed')
  ).toBe('false')
  fireEvent.click(screen.getByRole('button', { name: 'Delete ATK limit' }))
  expect(screen.queryByRole('textbox', { name: 'Minimum ATK' })).toBeNull()
  fireEvent.click(optimizeButton())
  expect(await screen.findByText(/Build 1:/)).toBeTruthy()
  expect(screen.queryByText(/no builds match/i)).toBeNull()
  expect(screen.queryByText(/previous search/i)).toBeNull()
  expect(screen.getByRole('group', { name: 'Build 1' }).textContent).toMatch(
    /\+[\d.]+% vs equipped/
  )
  act(() => {
    database.optConfigs.set(configId, { slot6: ['atk_'] })
  })
  expect(screen.getByText(/previous search/i)).toBeTruthy()
  expect(
    screen.queryByText(
      /ready to search|complete the requirements above|no builds match/i
    )
  ).toBeNull()
  expect(screen.queryByText(/vs equipped/)).toBeNull()
  expect(screen.queryByRole('progressbar')).toBeNull()
})
