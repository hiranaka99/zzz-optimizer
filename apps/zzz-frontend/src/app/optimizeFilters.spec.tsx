import {
  allDiscSlotKeys,
  allSpecialtyKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  defaultOptConfig,
  initialWengine,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import { getRecommendedDiscs } from '@genshin-optimizer/zzz/stats/recommended-discs'
import { act, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { addDisc } from './gearTestUtils'
import {
  openDiscFilters,
  openOptimize,
  optimizeButton,
  renderOptimize,
  setupAnby,
  targetTurboVolt,
  trackRenders,
} from './optimizeTestUtils'

afterEach(() => vi.unstubAllGlobals())

it.each(['Disc filters', 'W-Engine filters and conditionals'])(
  'moves focus into %s and restores it on Close and Escape',
  async (name) => {
    await openOptimize({ optWengine: true })
    const opener = screen.getByRole('button', { name })
    await act(async () => opener.focus())
    for (const dismiss of ['Close', 'Escape']) {
      fireEvent.click(opener)
      const dialog = screen.getByRole('dialog', { name })
      expect(within(dialog).getByRole('heading', { name })).toBeTruthy()
      const close = within(dialog).getByRole('button', { name: 'Close' })
      expect(document.activeElement).toBe(close)
      await act(async () => {
        if (dismiss === 'Close') fireEvent.click(close)
        else fireEvent.keyDown(close, { key: 'Escape' })
      })
      expect(screen.queryByRole('dialog', { name })).toBeNull()
      expect(document.activeElement).toBe(opener)
    }
  }
)

it('distinguishes main stats by slot and keeps disc choices after dismissal', async () => {
  await openOptimize()
  const opener = screen.getByRole('button', {
    name: 'Disc filters',
  })
  expect(screen.getByText('Disc 6').textContent).toBe('Disc 6 0')
  fireEvent.click(opener)
  for (const name of ['Minimum disc level', 'Maximum disc level']) {
    expect(screen.getByRole('spinbutton', { name })).toBeTruthy()
    expect(screen.getByRole('slider', { name })).toBeTruthy()
  }
  const choice = (name: string, pressed: boolean) =>
    screen.getByRole('button', { name, pressed })
  expect(choice('Slot 4 main stat HP%', true)).toBeTruthy()
  fireEvent.click(choice('Slot 4 main stat HP%', true))
  expect(choice('Slot 4 main stat HP%', false)).toBeTruthy()
  expect(choice('Slot 4 main stat ATK% Recommended', true)).toBeTruthy()
  expect(choice('Slot 5 main stat HP%', true)).toBeTruthy()
  const slot4 = within(screen.getByRole('group', { name: 'Slot 4 main stat' }))
  const allowed = () =>
    slot4.getAllByRole('button', { pressed: true }).map((b) => b.textContent)
  fireEvent.click(slot4.getByRole('button', { name: 'All' }))
  expect(allowed()).toHaveLength(6)
  fireEvent.click(slot4.getByRole('button', { name: 'Only…' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'ATK%' }))
  expect(allowed()).toEqual([expect.stringContaining('ATK%')])
  fireEvent.click(choice('Use equipped discs', false))
  fireEvent.click(choice('Allow rainbow builds', false))
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(screen.getByText('Disc 4').textContent).toBe('Disc 4 0')
  expect(screen.getByText('Disc 6').textContent).toBe('Disc 6 1')
  fireEvent.click(opener)
  expect(choice('Use equipped discs', true)).toBeTruthy()
  expect(choice('Allow rainbow builds', true)).toBeTruthy()
  expect(choice('Slot 4 main stat HP%', false)).toBeTruthy()
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  })
})

it('enables W-Engine filters with optimization and preserves the selected options', async () => {
  await openOptimize()
  const optimize = screen.getByRole('button', {
    name: 'Optimize W-Engine',
    pressed: false,
  })
  const opener = () =>
    screen.queryByRole('button', { name: 'W-Engine filters and conditionals' })
  expect(opener()).toBeNull()
  expect(screen.getByText(/uses the equipped W-Engine/i)).toBeTruthy()
  fireEvent.click(optimize)
  expect(optimize.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(opener()!)
  const equipped = await screen.findByRole('button', {
    name: 'Use equipped W-Engines',
    pressed: false,
  })
  for (const name of ['Minimum W-Engine level', 'Maximum W-Engine level']) {
    expect(screen.getByRole('spinbutton', { name })).toBeTruthy()
    expect(screen.getByRole('slider', { name })).toBeTruthy()
  }
  const maximum = screen.getByRole<HTMLInputElement>('spinbutton', {
    name: 'Maximum W-Engine level',
  })
  const upperBound = screen
    .getByRole('slider', { name: 'Maximum W-Engine level' })
    .getAttribute('aria-valuemax')
  fireEvent.change(maximum, {
    target: { value: String(Number(upperBound) + 1) },
  })
  fireEvent.blur(maximum)
  expect(maximum.value).toBe(upperBound)
  expect(
    screen.getByRole('button', { name: /^Stun,/, pressed: true })
  ).toBeTruthy()
  fireEvent.click(equipped)
  expect(equipped.getAttribute('aria-pressed')).toBe('true')
  const attack = screen.getByRole('button', {
    name: /^Attack,/,
    pressed: false,
  })
  act(() => attack.focus())
  fireEvent.click(attack)
  expect(screen.getByRole('button', { name: /^Attack,/, pressed: true })).toBe(
    document.activeElement
  )
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  fireEvent.click(optimize)
  expect(opener()).toBeNull()
  fireEvent.click(optimize)
  fireEvent.click(opener()!)
  expect(
    await screen.findByRole('button', {
      name: 'Use equipped W-Engines',
      pressed: true,
    })
  ).toBeTruthy()
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  })
})

it('shows owned and conditional-active W-Engines until all sheets are requested', async () => {
  const { database } = setupAnby({ optWengine: true })
  database.wengines.new(initialWengine('DemaraBatteryMarkII'))
  // SteamOven.ts registers the stacks conditional even for a preview.
  database.teams.setConditional('Anby', 'SteamOven', 'stacks', 'Anby', null, 1)
  await renderOptimize(database)
  fireEvent.click(
    screen.getByRole('button', {
      name: /^W-Engine filters and conditionals.*1/,
    })
  )
  const modal = within(await screen.findByRole('dialog'))
  await modal.findByText('Demara Battery Mark II')
  expect(modal.getByText('Steam Oven')).toBeTruthy()
  expect(modal.queryByText('Hellfire Gears')).toBeNull()
  fireEvent.click(modal.getByRole('button', { name: 'Show all W-Engines' }))
  await modal.findByText('Hellfire Gears')
  fireEvent.click(
    modal.getByRole('button', { name: 'Show relevant W-Engines' })
  )
  expect(modal.queryByText('Hellfire Gears')).toBeNull()
  expect(modal.getByText('Steam Oven')).toBeTruthy()
})

it('keeps W-Engine cards stable when eligibility is unchanged and updates counts for newly eligible copies', async () => {
  const renderCard = vi.fn()
  const { database } = await openOptimize(
    { optWengine: true },
    trackRenders('MuiCardHeader', renderCard, ({ avatar }) => Boolean(avatar))
  )
  renderCard.mockClear()
  fireEvent.click(
    screen.getByRole('button', { name: 'W-Engine filters and conditionals' })
  )
  await screen.findByText('Demara Battery Mark II')
  expect(renderCard).toHaveBeenCalled()
  renderCard.mockClear()
  fireEvent.click(
    screen.getByRole('button', { name: 'Use equipped W-Engines' })
  )
  expect(renderCard).not.toHaveBeenCalled()
  act(() => {
    database.wengines.new(initialWengine('DemaraBatteryMarkII'))
  })
  expect(renderCard).toHaveBeenCalled()
  expect(
    screen.getByText('Demara Battery Mark II').closest('.MuiCardHeader-root')
      ?.textContent
  ).toContain('2')
})

it('finds disc sets by name, also those without eligible discs', async () => {
  await openOptimize()
  await openDiscFilters()
  const row = () => screen.getAllByRole('listitem').map((r) => r.textContent)
  expect(row().some((text) => text.includes('Branch & Blade'))).toBe(false)
  const search = screen.getByRole('searchbox', { name: 'Find a set' })
  fireEvent.change(search, { target: { value: 'branch' } })
  expect(row()).toEqual([expect.stringMatching(/^Branch & Blade Song0 discs/)])
  fireEvent.change(search, { target: { value: 'no such set' } })
  expect(screen.getByText('No set matches this name.')).toBeTruthy()
  fireEvent.change(search, { target: { value: '' } })
  expect(row().find((text) => text.startsWith('Bloodwing Nocturne'))).toContain(
    'none in slot'
  )
})

it('counts distinct slots and keeps active sets visible when a slot is lost', async () => {
  const { database } = setupAnby({ levelLow: 0 })
  // HakushinData c89ce79a, equipment/33200.json, Desc4
  const disc = { setKey: 'KingOfTheSummit' as const, substats: [] }
  for (const slot of ['1', '2', '3', '3'] as const)
    addDisc(database, slot, disc)
  await renderOptimize(database)
  const shortcut = { name: '0 disc conditionals on' }
  expect(screen.queryByRole('button', shortcut)).toBeNull()
  let fourth: string
  await act(async () => {
    fourth = addDisc(database, '4', disc)
  })
  await act(async () => {
    fireEvent.click(screen.getByRole('button', shortcut))
  })
  const dialog = within(
    screen.getByRole('dialog', { name: 'Set conditionals' })
  )
  await act(async () => {
    fireEvent.click(dialog.getAllByRole('button', { pressed: false })[0])
  })
  await act(async () => {
    database.discs.remove(fourth)
  })
  expect(dialog.getByText('King of the Summit')).toBeTruthy()
  await act(async () => {
    fireEvent.click(dialog.getByRole('button', { name: 'Turn all off' }))
  })
  expect(dialog.queryByText('King of the Summit')).toBeNull()
})

it('sets the disc conditionals apart from the filters, renders only the changed card and turns all off', async () => {
  const renderCard = vi.fn()
  const { database } = await openOptimize(
    { levelLow: 0, useEquipped: true },
    trackRenders('MuiCardHeader', renderCard, ({ avatar }) => Boolean(avatar))
  )
  const opener = screen.getByRole('button', { name: 'Set conditionals' })
  const assumed = () =>
    screen.getByRole('button', { name: /disc conditionals? on$/ })
  await act(async () => {
    fireEvent.click(opener)
  })
  const dialog = within(
    screen.getByRole('dialog', { name: 'Set conditionals' })
  )
  fireEvent.click(dialog.getByRole('button', { name: 'Show all sets' }))
  const off = dialog.getAllByRole('button', { pressed: false })
  renderCard.mockClear()
  await act(async () => {
    fireEvent.click(off[0])
  })
  expect(renderCard).not.toHaveBeenCalled()
  expect(database.teams.get('Anby')?.frames[0].conditionals).toHaveLength(1)
  const allOff = dialog.getByRole('button', { name: 'Turn all off' })
  await act(async () => {
    allOff.focus()
    fireEvent.click(allOff)
  })
  expect(database.teams.get('Anby')?.frames[0].conditionals).toEqual([])
  expect(document.activeElement?.textContent).toMatch(/^Every build with/)
  await act(async () => {
    fireEvent.click(dialog.getByRole('button', { name: 'Close' }))
  })
  act(() => {
    database.teams.setConditionals('Anby', [
      {
        sheet: 'KingOfTheSummit',
        condKey: 'launchExSpecialOrChain',
        src: 'Anby',
        dst: null,
        condValue: 1,
      },
    ])
  })
  expect(assumed().textContent).toBe('1 disc conditional on')
  expect(opener.textContent).toBe('Set conditionals · 1 conditional on')
})

it('warns before a search without set rules gets huge, and offers the 4p + 2p layout', async () => {
  const { database, configId } = await openOptimize({ levelLow: 0 })
  const add = (count: number) => {
    for (const slotKey of allDiscSlotKeys)
      for (let i = 0; i < count; i++)
        addDisc(database, slotKey, {
          setKey: 'AstralVoice',
          level: 15,
          // No slot has PEN as its main stat, which would make the disc invalid.
          substats: [{ key: 'pen', upgrades: 1 }],
        })
  }
  const warning = () => screen.queryByText(/combinations, because rainbow/)
  act(() => {
    database.optConfigs.set(configId, { allowRainbow: true, optWengine: true })
  })
  expect(warning()).toBeNull()
  act(() => add(110))
  expect(warning()).toBeTruthy()
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Search 4p + 2p only' }))
  })
  expect(database.optConfigs.get(configId)?.allowRainbow).toBe(false)
  expect(warning()).toBeNull()
  expect(document.activeElement).toBe(
    screen.getByRole('region', { name: 'Search controls' })
  )
})

it('starts a new Agent on the discs the game recommends, and marks them even when not allowed', async () => {
  const { database, configId } = setupAnby({})
  database.optConfigs.remove(configId)
  database.teams.set('Anby', (team) => ({
    teammates: team.teammates.map((t) => ({ ...t, optConfigId: undefined })),
  }))
  await renderOptimize(database)
  await openDiscFilters()
  expect(
    screen.getByText('Recommended by the game for this agent')
  ).toBeTruthy()
  expect(
    screen.getByText(
      '4p · King of the Summit, Shockstar Disco, Swing Jazz, or Thunder Metal'
    )
  ).toBeTruthy()
  // The last two have the 2-piece effect of Swing Jazz.
  expect(
    screen.getByText(
      '2p · King of the Summit, Shockstar Disco, Swing Jazz, Thunder Metal, Bloodwing Nocturne, or Moonlight Lullaby'
    )
  ).toBeTruthy()
  const marked = () =>
    screen
      .getAllByRole('listitem')
      .filter((row) => row.textContent.includes('Recommended'))
  expect(marked()).toHaveLength(4)
  for (const set of ['Bloodwing Nocturne', 'Moonlight Lullaby']) {
    const rule = (pieces: number, pressed: boolean) =>
      screen.getByRole('button', { name: `Allow ${pieces}p ${set}`, pressed })
    expect(rule(2, true).closest('li')?.textContent).not.toContain(
      'Recommended'
    )
    expect(rule(4, false)).toBeTruthy()
  }
  fireEvent.click(
    screen.getByRole('button', { name: 'Allow 2p Moonlight Lullaby' })
  )
  expect(
    screen.getByText(
      '2p · King of the Summit, Shockstar Disco, Swing Jazz, Thunder Metal, or Bloodwing Nocturne'
    )
  ).toBeTruthy()

  const impact = 'Slot 6 main stat Impact% Recommended'
  expect(
    screen.getByRole('button', { name: impact, pressed: true })
  ).toBeTruthy()
  expect(
    screen.getByRole('button', { name: 'Slot 6 main stat HP%', pressed: false })
  ).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Reset 2p' }))
  fireEvent.click(screen.getByRole('button', { name: 'Reset 4p' }))
  fireEvent.click(screen.getByRole('button', { name: impact }))
  expect(screen.getByText('4p · Any set')).toBeTruthy()
  expect(
    screen.getByRole('button', { name: impact, pressed: false })
  ).toBeTruthy()
  expect(marked()).toHaveLength(4)
})

it('keeps saved disc sets, and restores the ones a new Agent starts with', async () => {
  const { sets } = getRecommendedDiscs('Anby')
  const { database, configId } = setupAnby({
    ...defaultOptConfig('Anby'),
    setFilter2: sets,
  })
  await renderOptimize(database)
  const filters = () => database.optConfigs.get(configId)
  const restore = () =>
    screen.queryByRole('button', { name: 'Restore defaults' })
  expect(filters()?.setFilter2).toEqual(sets)
  expect(screen.getByText('2p set · 4 allowed')).toBeTruthy()

  fireEvent.click(restore()!)
  expect(filters()).toMatchObject(defaultOptConfig('Anby'))
  expect(screen.getByText('2p set · 6 allowed')).toBeTruthy()
  expect(screen.getByText('4p set · 4 allowed')).toBeTruthy()
  expect(restore()).toBeNull()

  // The order in which sets were chosen makes no difference.
  await openDiscFilters()
  const swingJazz = screen.getByRole('button', { name: 'Allow 2p Swing Jazz' })
  fireEvent.click(swingJazz)
  expect(restore()).toBeTruthy()
  fireEvent.click(swingJazz)
  expect(restore()).toBeNull()
})

it('allows alternative disc sets and clears choices independently', async () => {
  await openOptimize()
  await openDiscFilters()
  expect(screen.getByRole('heading', { name: 'Disc sets' })).toBeTruthy()
  expect(screen.getByText('2p · Any set')).toBeTruthy()
  expect(screen.getByText('4p · Any set')).toBeTruthy()
  const first = screen.getByRole('button', { name: 'Allow 4p Astral Voice' })
  const second = screen.getByRole('button', {
    name: 'Allow 4p Bloodwing Nocturne',
  })
  expect(first.getAttribute('aria-pressed')).toBe('false')
  expect(second.getAttribute('aria-pressed')).toBe('false')
  fireEvent.click(first)
  expect(screen.getByText('4p · Astral Voice')).toBeTruthy()
  expect(screen.getByText('2p · Any set')).toBeTruthy()
  expect(first.getAttribute('aria-pressed')).toBe('true')
  expect(second.getAttribute('aria-pressed')).toBe('false')
  const pair = screen.getByRole('button', {
    name: 'Allow 2p Bloodwing Nocturne',
  })
  fireEvent.click(pair)
  fireEvent.click(second)
  expect(
    screen.getByText('4p · Astral Voice or Bloodwing Nocturne')
  ).toBeTruthy()
  expect(first.getAttribute('aria-pressed')).toBe('true')
  expect(second.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(first)
  expect(screen.getByText('4p · Bloodwing Nocturne')).toBeTruthy()
  fireEvent.click(second)
  expect(screen.getByText('4p · Any set')).toBeTruthy()
  expect(pair.getAttribute('aria-pressed')).toBe('true')

  fireEvent.click(first)
  const resetPair = screen.getByRole('button', { name: 'Reset 2p' })
  await act(async () => resetPair.focus())
  await act(async () => {
    fireEvent.click(resetPair)
  })
  expect(document.activeElement).toBe(screen.getByText('2p · Any set'))
  expect(first.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(pair)
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Reset 4p' }))
  })
  expect(document.activeElement).toBe(screen.getByText('4p · Any set'))
  expect(first.getAttribute('aria-pressed')).toBe('false')
  expect(screen.getByText('2p · Bloodwing Nocturne')).toBeTruthy()
})

it('keeps a chosen disc set with no eligible discs visible in relevant sets', async () => {
  await openOptimize()
  await openDiscFilters()
  const name = 'Allow 2p Branch & Blade Song'
  expect(screen.queryByRole('button', { name })).toBeNull()
  const toggle = screen.getByRole('button', { name: 'Show all sets' })
  act(() => toggle.focus())
  fireEvent.click(toggle)
  expect(screen.getByRole('button', { name: 'Show relevant sets' })).toBe(
    toggle
  )
  const choice = await screen.findByRole('button', { name, pressed: false })
  expect(document.activeElement).toBe(toggle)
  fireEvent.click(choice)
  fireEvent.click(screen.getByRole('button', { name: 'Show relevant sets' }))
  expect(screen.getByText('2p · Branch & Blade Song')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name, pressed: true }))
  expect(screen.getByText('2p · Any set')).toBeTruthy()
  expect(screen.queryByRole('button', { name })).toBeNull()
})

it('reopens saved disc set rules and searches only the allowed combinations', async () => {
  const { database, view } = await openOptimize({
    optWengine: true,
    useEquipped: true,
  })
  act(() => targetTurboVolt(database))
  const search = () => {
    fireEvent.keyDown(screen.getByRole('heading', { name: 'Disc sets' }), {
      key: 'Escape',
    })
    fireEvent.click(optimizeButton())
  }
  await openDiscFilters()
  fireEvent.click(screen.getByRole('button', { name: 'Allow 4p Astral Voice' }))
  fireEvent.click(screen.getByRole('button', { name: 'Allow 2p Astral Voice' }))
  view.unmount()

  await renderOptimize(new ZzzDatabase(1, database.storage))
  await openDiscFilters()
  expect(
    screen.getByRole('button', { name: 'Allow 4p Astral Voice', pressed: true })
  ).toBeTruthy()
  expect(
    screen.getByRole('button', { name: 'Allow 2p Astral Voice', pressed: true })
  ).toBeTruthy()
  search()
  expect(await screen.findByText(/no builds match/i)).toBeTruthy()

  // The only available layout has Astral Voice in slots 1–4 and Bloodwing in 5–6.
  await openDiscFilters()
  fireEvent.click(
    screen.getByRole('button', { name: 'Allow 2p Bloodwing Nocturne' })
  )
  search()
  expect(await screen.findByText(/Build 1:/)).toBeTruthy()
})

it('removes only the requested set rule when all six slot counts stay the same', async () => {
  const { database } = await openOptimize({
    optWengine: true,
    useEquipped: true,
    setFilter2: ['BloodwingNocturne'],
    setFilter4: ['ChaoticMetal'],
  })
  act(() => targetTurboVolt(database))
  const slotCounts = () =>
    allDiscSlotKeys.map((slot) => screen.getByText(`Disc ${slot}`).textContent)
  const before = slotCounts()
  fireEvent.click(optimizeButton())
  expect(await screen.findByText(/no builds match/i)).toBeTruthy()
  fireEvent.click(
    screen.getByRole('button', { name: 'Remove 4p set · Chaotic Metal' })
  )
  expect(screen.queryByText(/no builds match/i)).toBeNull()
  expect(slotCounts()).toEqual(before)
  expect(screen.queryByText('4p set · Chaotic Metal')).toBeNull()
  expect(screen.getByText('2p set · Bloodwing Nocturne')).toBeTruthy()
  fireEvent.click(optimizeButton())
  expect(await screen.findByText(/Build 1:/)).toBeTruthy()
})

it('reopens saved disc filters with only the chosen restrictions cleared', async () => {
  const { database, view } = await openOptimize({
    levelLow: 10,
    slot4: ['atk_'],
    slot5: ['hp_'],
    setFilter2: ['AstralVoice', 'BloodwingNocturne'],
  })
  expect(screen.getByText('2p set · 2 allowed')).toBeTruthy()
  expect(screen.getByText('Disc levels · 10–15')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Remove Slot 4 · ATK%' }))
  expect(screen.getByText('Disc 4').textContent).toContain('1')
  fireEvent.click(
    screen.getByRole('button', { name: 'Remove Disc levels · 10–15' })
  )
  view.unmount()
  await renderOptimize(new ZzzDatabase(1, database.storage))
  expect(screen.queryByText(/Slot 4 ·/)).toBeNull()
  expect(screen.queryByText(/Disc levels ·/)).toBeNull()
  expect(screen.getByText('Slot 5 · HP%')).toBeTruthy()
  await openDiscFilters()
  expect(
    screen.getByRole<HTMLInputElement>('slider', { name: 'Minimum disc level' })
      .value
  ).toBe('0')
  const reset = screen.getByRole('button', { name: /reset 2p/i })
  fireEvent.click(reset)
  fireEvent.keyDown(reset, { key: 'Escape' })
  expect(screen.queryByText('2p set · 2 allowed')).toBeNull()
  expect(screen.getByText('Slot 5 · HP%')).toBeTruthy()
})

it('resets W-Engine filters to the Agent’s defaults without turning W-Engine search off', async () => {
  const { database, configId } = await openOptimize({
    optWengine: true,
    wlevelLow: 60,
    wEngineTypes: ['stun'],
    slot4: ['atk_'],
  })
  const wengines = () =>
    within(screen.getByRole('group', { name: 'W-Engine defaults' }))
  const resets = () =>
    screen.queryAllByRole('button', { name: 'Restore defaults' })
  expect(wengines().getByText('Specialty · Stun')).toBeTruthy()
  // Only the disc filters differ from the defaults here.
  expect(resets()).toHaveLength(1)

  fireEvent.click(screen.getByRole('button', { name: /^Remove Specialty/ }))
  fireEvent.click(screen.getByRole('button', { name: /^Remove W-Engine lev/ }))
  expect(database.optConfigs.get(configId)).toMatchObject({
    wlevelLow: 0,
    wlevelHigh: 60,
    wEngineTypes: [...allSpecialtyKeys],
  })
  fireEvent.click(resets()[0])
  expect(database.optConfigs.get(configId)).toMatchObject({
    optWengine: true,
    wlevelLow: 60,
    wlevelHigh: 60,
    wEngineTypes: ['stun'],
    slot4: ['atk_'],
  })
  expect(wengines().getByText('Specialty · Stun')).toBeTruthy()
})

it('distinguishes defaults and removes active equipment rules independently', async () => {
  const { database } = await openOptimize({
    wlevelLow: 20,
    wEngineTypes: ['attack'],
  })
  act(() => targetTurboVolt(database))
  const defaults = screen.getByRole('group', { name: 'Disc defaults' })
  expect(within(defaults).getByText('Disc levels · 15')).toBeTruthy()
  expect(within(defaults).getByText('4p + 2p only')).toBeTruthy()
  expect(screen.queryByText(/Specialty ·/)).toBeNull()
  expect(screen.queryByText(/W-Engine levels ·/)).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Optimize W-Engine' }))
  const remove = (name: string) =>
    act(async () => {
      fireEvent.click(screen.getByRole('button', { name: `Remove ${name}` }))
    })
  const start = optimizeButton()
  expect(screen.getByText('W-Engine levels · 20–60')).toBeTruthy()
  await remove('Specialty · Attack')
  expect(screen.queryByText(/Specialty ·/)).toBeNull()
  expect(start.disabled).toBe(true)
  await remove('Other agents’ discs excluded')
  expect(start.disabled).toBe(false)
  await remove('4p + 2p only')
  await remove('Other agents’ W-Engines excluded')
  expect(screen.getByText('W-Engine levels · 20–60')).toBeTruthy()
  await remove('W-Engine levels · 20–60')
  expect(screen.queryByText(/W-Engine levels ·/)).toBeNull()
  expect(
    screen.getByRole('button', { name: 'W-Engine filters and conditionals' })
  ).toBe(document.activeElement)
  expect(screen.getByText('Disc levels · 15')).toBeTruthy()
  await remove('Disc levels · 15')
  expect(screen.queryByRole('group', { name: 'Disc defaults' })).toBeNull()
  expect(screen.queryByRole('button', { name: /^Remove / })).toBeNull()
})
