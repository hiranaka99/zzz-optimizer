import { initialWengine, type ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeAll, expect, it, onTestFinished, vi } from 'vitest'
import {
  clickWhatWouldHelp,
  linkEmptyInventory,
  renderOptimize,
  setupAnby,
  switchAgent,
  targetTurboVolt,
} from './optimizeTestUtils'

const slow = { timeout: 10000 }

// The formulas of one W-Engine and the texts of another don't load, and a third
// one loads slowly.
const sheets = vi.hoisted(() => {
  let finish = () => {}
  const loaded = new Promise<void>((resolve) => {
    finish = resolve
  })
  return { loaded, finish }
})
vi.mock(
  '../../../../libs/zzz/formula/src/data/wengine/sheets/SixShooter.ts',
  () => {
    throw new Error('offline')
  }
)
vi.mock(
  '../../../../libs/zzz/formula-ui/src/wengine/sheets/SteamOven.tsx',
  () => {
    throw new Error('offline')
  }
)
vi.mock(
  '../../../../libs/zzz/formula-ui/src/wengine/sheets/BoxCutter.tsx',
  async (original) => {
    await sheets.loaded
    return original()
  }
)

/** Anby, a Stun Agent, with a W-Engine and a hit that scales with ATK. */
function setup() {
  const { database } = setupAnby({})
  targetTurboVolt(database)
  const equipped = database.wengines.new({
    ...initialWengine('DemaraBatteryMarkII'),
    location: 'Anby',
  })
  return { database, equipped }
}

async function open(database: ZzzDatabase) {
  await renderOptimize(database)
  await clickWhatWouldHelp()
}

const trial = () =>
  within(screen.getByRole('region', { name: 'Try another W-Engine' }))

/** Picks a W-Engine, also one that the picker leaves out at first */
async function pick(name: string, all = false) {
  const opener = await trial().findByRole('button', { name: /^Choose a/ })
  await act(async () => {
    opener.focus()
    fireEvent.click(opener)
  })
  const picker = within(
    await screen.findByRole('dialog', { name: 'Select a W-Engine' }, slow)
  )
  if (all) fireEvent.click(picker.getByRole('button', { name: /^All/ }))
  await act(async () => {
    fireEvent.click(picker.getByRole('button', { name }))
  })
}

const resultText = () => trial().getByRole('status').textContent!
/** The gain in percent, or 0 for no gain, once it is calculated */
async function gain() {
  await waitFor(
    () => expect(resultText()).toMatch(/([+-][\d.]+%|No gain)$/),
    slow
  )
  const [, percent] = resultText().match(/([+-][\d.]+)%$/) ?? []
  return Number(percent ?? 0)
}
const targetNow = () =>
  Number(
    screen
      .getByLabelText('What the numbers use')
      .textContent!.match(/now ([\d.]+)/)![1]
  )
const effectSwitch = () =>
  trial().findByRole('button', { pressed: false }, slow)

// The first render imports the sheets, the Optimize panel and the picker. On a
// busy machine that takes seconds, so keep it out of the first test's time limit.
beforeAll(async () => {
  const { database } = setup()
  await open(database)
  await pick('Spectral Gaze')
  await gain()
  cleanup()
}, 60000)

afterEach(() => vi.unstubAllGlobals())

const allOff = /All conditional effects of this W-Engine are off/

it('shows the gain of a W-Engine that isn’t owned, with its effects off and on', async () => {
  const { database, equipped } = setup()
  await open(database)
  const before = JSON.stringify(database.storage.entries)
  const now = targetNow()
  expect(trial().getByText(/discs stay the same/i)).toBeTruthy()
  await pick('Spectral Gaze')
  const off = await gain()
  expect(await trial().findByText(allOff, {}, slow)).toBeTruthy()
  await act(async () => void fireEvent.click(await effectSwitch()))
  const on = await gain()
  expect(trial().queryByText(allOff)).toBeNull()
  expect(on).toBeGreaterThan(off)
  expect(targetNow()).toBe(now)
  expect(JSON.stringify(database.storage.entries)).toBe(before)

  // The same after really adding and equipping it
  await act(async () => {
    database.wengines.new({
      ...initialWengine('SpectralGaze'),
      location: 'Anby',
    })
  })
  expect(database.wengines.get(equipped)!.location).toBe('')
  const promised = (percent: number) => (1 + percent / 100) * now
  await waitFor(() =>
    expect(Math.abs(targetNow() / promised(off) - 1)).toBeLessThan(0.001)
  )
  await act(async () => {
    const { teams } = database
    teams.setConditional(
      ...(['Anby', 'SpectralGaze', 'hit_aftershock_electric'] as const),
      ...(['Anby', null, 1] as const)
    )
  })
  await waitFor(() =>
    expect(Math.abs(targetNow() / promised(on) - 1)).toBeLessThan(0.001)
  )
}, 30000)

const setAftershock = (database: ZzzDatabase, on: number) =>
  database.teams.setConditional(
    ...(['Anby', 'SpectralGaze', 'hit_aftershock_electric'] as const),
    ...(['Anby', null, on] as const)
  )

it('starts with the saved effects, and forgets its own with another pick, Agent or opening', async () => {
  const { database } = setup()
  database.chars.getOrCreate('Billy')
  database.teams.getOrCreate('Billy')
  setAftershock(database, 1)
  await open(database)
  const before = JSON.stringify(database.teams.get('Anby'))
  await pick('Spectral Gaze')
  const on = await gain()
  const saved = await trial().findByRole('button', { pressed: true }, slow)
  await act(async () => void fireEvent.click(saved))
  expect(await gain()).toBeLessThan(on)
  expect(trial().getByText(allOff)).toBeTruthy()

  // Another pick and back
  await pick('Ice-Jade Teapot')
  await gain()
  await pick('Spectral Gaze')
  expect(await gain()).toBe(on)
  const again = await trial().findByRole('button', { pressed: true }, slow)
  await act(async () => void fireEvent.click(again))

  // Closing and opening the panel
  await clickWhatWouldHelp()
  await clickWhatWouldHelp()
  expect(trial().queryByRole('status')).toBeNull()
  await pick('Spectral Gaze')
  expect(await gain()).toBe(on)

  await switchAgent('Anby', 'Billy')
  expect(screen.queryByText('Try another W-Engine')).toBeNull()
  await switchAgent('Billy', 'Anby')
  await clickWhatWouldHelp()
  expect(trial().queryByRole('status')).toBeNull()
  expect(JSON.stringify(database.teams.get('Anby'))).toBe(before)
}, 60000)

it('follows the level, its cap and the phase as the W-Engine editor sets them', async () => {
  const { database } = setup()
  await open(database)
  await pick('Spectral Gaze')
  const level = trial().getByLabelText<HTMLInputElement>('Level')
  expect(level.value).toBe('60')
  expect(trial().getByRole('button', { name: 'Phase 1' })).toBeTruthy()
  await act(async () => void fireEvent.click(await effectSwitch()))
  const top = await gain()

  const setLevel = async (value: string) => {
    await act(async () => {
      fireEvent.change(level, { target: { value } })
      fireEvent.blur(level)
    })
    return gain()
  }
  const low = await setLevel('30')
  expect(low).toBeLessThan(top)
  // At a shared level, the higher cap has better stats.
  await act(async () => {
    fireEvent.click(trial().getByRole('button', { name: '/ 30' }))
  })
  const capped = await gain()
  expect(trial().getByRole('button', { name: '/ 40' })).toBeTruthy()
  expect(capped).toBeGreaterThan(low)
  expect(await setLevel('99')).toBe(top)
  expect(level.value).toBe('60')

  await act(async () => {
    fireEvent.click(trial().getByRole('button', { name: 'Phase 1' }))
  })
  // The menu takes the focus, for the keyboard.
  expect(document.activeElement?.closest('[role=menu]')).toBeTruthy()
  await act(async () => {
    fireEvent.click(screen.getByRole('menuitem', { name: 'Phase 5' }))
  })
  expect(await gain()).toBeGreaterThan(top)
}, 30000)

it('compares with no W-Engine, also while Live Import locks the inventory', async () => {
  const { database, equipped } = setup()
  database.wengines.remove(equipped)
  await linkEmptyInventory(database)
  await open(database)
  expect(database.canEditInventory()).toBe(false)
  const before = JSON.stringify(database.storage.entries)
  await pick('Spectral Gaze')
  expect(trial().getByText('Compared with no W-Engine')).toBeTruthy()
  const off = await gain()
  expect(off).toBeGreaterThan(0)
  await act(async () => void fireEvent.click(await effectSwitch()))
  expect(await gain()).toBeGreaterThan(off)
  expect(database.wengines.values).toHaveLength(0)
  expect(JSON.stringify(database.storage.entries)).toBe(before)
}, 30000)

it('says that the effect of a W-Engine of another specialty doesn’t work', async () => {
  const { database } = setup()
  await open(database)
  await pick('Hailstorm Shrine', true)
  const off = await gain()
  expect(
    await trial().findByText(/only works for Anomaly agents/, {}, slow)
  ).toBeTruthy()
  expect(trial().queryByText(allOff)).toBeNull()
  const stacks = trial().getByRole('slider')
  await act(async () => {
    fireEvent.change(stacks, { target: { value: '2' } })
  })
  expect(await gain()).toBe(off)
}, 30000)

// Joyau Dore's shares belong to each squad member. A teammate has it, too.
it('keeps Joyau Dore’s settings of the whole squad in the trial', async () => {
  const { database } = setup()
  const { chars, teams, wengines } = database
  for (const key of ['Velina', 'Piper'] as const) chars.getOrCreate(key)
  teams.getOrCreate('Velina')
  teams.setTeammate('Velina', 'Piper', 0)
  teams.setTargetHit('Velina', {
    sheet: 'Velina',
    name: 'anomalyDmgInst',
    dim: 'anomalyDmg',
  })
  wengines.new({ ...initialWengine('JoyauDore'), location: 'Piper' })
  const used = ['JoyauDore', 'windExSpecialUsed'] as const
  teams.setConditional('Velina', ...used, 'Piper', null, 2)
  database.dbMeta.set({ optCharKey: 'Velina' })
  await open(database)
  const before = JSON.stringify(database.storage.entries)
  await pick('Joyau Dore')
  expect(await trial().findByText(allOff, {}, slow)).toBeTruthy()
  const stacks = trial().getByRole<HTMLInputElement>('slider')
  expect(stacks.value).toBe('0')
  await act(async () => {
    fireEvent.change(stacks, { target: { value: '2' } })
  })
  const full = await gain()
  const share = trial().getByLabelText<HTMLInputElement>(
    /Share of Velina.s Anomaly buildup/
  )
  expect(share.value).toBe('100')
  const setShare = (value: string) =>
    act(async () => {
      fireEvent.change(share, { target: { value } })
      fireEvent.blur(share)
    })
  await setShare('0')
  expect(await gain()).toBeLessThan(full)
  // Only works if the field knows the value from the trial.
  await setShare('100')
  expect(await gain()).toBe(full)
  expect(JSON.stringify(database.storage.entries)).toBe(before)
}, 30000)

it('leaves the page usable while a W-Engine loads', async () => {
  const { database } = setup()
  await open(database)
  await pick('Box Cutter')
  expect(trial().getByText(/Loading the effects/)).toBeTruthy()
  await gain()
  expect(targetNow()).toBeGreaterThan(0)
  const picker = trial().getByRole('button', { name: /^Choose a/ })
  expect(document.activeElement).toBe(picker)
  await act(async () => sheets.finish())
  expect(await trial().findByText(allOff, {}, slow)).toBeTruthy()
}, 30000)

it('says what couldn’t load, and works for the next pick', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  onTestFinished(() => error.mockRestore())
  const { database } = setup()
  await open(database)
  await pick('Six Shooter')
  await trial().findByText(/Could not calculate this W-Engine/, {}, slow)
  expect(trial().queryByText(/Could not show the effects/)).toBeNull()
  await pick('Steam Oven')
  await trial().findByText(/Could not show the effects/, {}, slow)
  await gain()
  await pick('Spectral Gaze')
  expect(await trial().findByText(allOff, {}, slow)).toBeTruthy()
  expect(targetNow()).toBeGreaterThan(0)
}, 30000)
