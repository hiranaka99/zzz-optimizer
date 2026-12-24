import { getTeamEnemy, type ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { renderOptimize, setupAnby } from './optimizeTestUtils'

const host = 'https://static.nanoka.cc/'
const thrall = 'Ye Shiyuan the Thrall'

// Cut down from the answers of 24 December 2026, with their real IDs, levels,
// dates and markup.
const monsters = (list: Record<number, [id: number, name: string]>) => ({
  1: {
    waves_num: 1,
    monster_list: Object.fromEntries(
      Object.entries(list).map(([variant, [id, name]]) => [
        variant,
        { id, name, image: '', element: {}, stats: {} },
      ])
    ),
  },
})
const pierce = {
  title: 'Pierce',
  desc: '· <color=#FFFFFF>Armorer</color> specialty Agents gain <color=#2BAD00>20%</color> <color=#FF5521>Fire DMG</color> and <color=#2BAD00>20%</color> Sharp DMG.',
}
const deadlyAssault = {
  id: 690521,
  name: 'Trial',
  modes: [
    {
      id: 690521,
      zone_type: 1001,
      zone: {
        69052102: {
          name: thrall,
          stage_num: 2,
          monster_level: 70,
          layer_buff: {
            69012102: { title: '', desc: '' },
            69013004: {
              title: '69013004_Title',
              desc: '· Suitable for Agents with <IconMap:Icon_AvatarClass_Stun><color=#FFAF2C>Stun</color> specialty.',
            },
          },
          selectable_buff: { 69015201: pierce },
          layer_room: monsters({ 31353: [30042, thrall] }),
        },
        69052103: {
          name: 'Girtablullu',
          stage_num: 3,
          monster_level: 70,
          layer_buff: {},
          selectable_buff: { 69015201: pierce },
          layer_room: monsters({ 31661: [40006, 'Girtablullu'] }),
        },
      },
    },
  ],
}
const nextDeadlyAssault = {
  modes: [
    {
      zone: {
        69053101: {
          name: 'Kusarikku',
          monster_level: 70,
          layer_buff: {},
          layer_room: monsters({ 31711: [40010, 'Kusarikku'] }),
        },
      },
    },
  ],
}
const shiyuDefense = {
  id: 62063,
  name: 'Critical Node',
  zone: {
    6206301: {
      name: 'Critical Node: First Frontier',
      monster_level: 50,
      layer_buff: {},
      layer_room: monsters({
        11253: [10006, 'Light Jaeger'],
        11274: [10007, 'Rookie Jaeger'],
        11443: [20008, 'Lightfoot Rover'],
        11454: [20007, 'Heavy Striker'],
      }),
    },
    6206303: {
      name: 'Critical Node: Third Frontier',
      monster_level: 60,
      layer_buff: {},
      layer_room: monsters({
        31151: [10033, 'Miasmic Trooper - Shieldguard'],
      }),
    },
    6206305: {
      name: '',
      monster_level: 0,
      layer_buff: {},
      layer_room: {},
      child: [62063051, 62063052],
    },
    62063051: {
      name: 'Room 1',
      monster_level: 70,
      layer_buff: {},
      layer_room: monsters({ 32001: [30056, 'Metamorphosed - Tepes'] }),
      child: [],
    },
    62063052: {
      name: 'Room 2',
      monster_level: 70,
      layer_buff: {},
      layer_room: monsters({
        11512: [200131, 'Wicked Wraith'],
        32001: [30056, 'Metamorphosed - Tepes'],
      }),
      child: [],
    },
  },
}
const files: Record<string, unknown> = {
  'manifest.json': {
    zzz: { latest: '3.5.3+21449960', available: ['3.4'], live: '3.4' },
  },
  'zzz/3.4/boss.json': {
    690511: { begin: '2026-12-02 04:00:00', end: '2026-12-18 03:59:59' },
    690521: { begin: '2026-12-18 04:00:00', end: '2027-01-01 03:59:59' },
    690531: { begin: '2027-01-01 04:00:00', end: '2027-01-15 03:59:59' },
  },
  'zzz/3.4/shiyu.json': {
    61001: { sort: 2, en: 'Stable Node' },
    62063: { begin: '2026-12-11 04:00:00', end: '2026-12-25 03:59:59' },
  },
  'zzz/3.4/en/boss/690521.json': deadlyAssault,
  'zzz/3.4/en/boss/690531.json': nextDeadlyAssault,
  'zzz/3.4/en/shiyu/62063.json': shiyuDefense,
}
const withFights = (zone: object, file = 'zzz/3.4/en/shiyu/62063.json') => ({
  [file]: { zone },
})

/** Anything that isn't in `files` can't be reached. */
function stubHost(changed: Record<string, unknown> = {}) {
  const answers = { ...files, ...changed }
  const fetch = vi.fn(async (url: string, _init?: RequestInit) => {
    const answer = answers[url.replace(host, '')]
    if (answer === undefined) throw new TypeError('Failed to fetch')
    return answer instanceof Response ? answer : Response.json(answer)
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

beforeEach(() => {
  // The recent picks stay on the device.
  localStorage.clear()
  // Only the date: the page needs its timers.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 24, 12) })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const saved = (database: ZzzDatabase) =>
  getTeamEnemy(database.teams.get('Anby')!)
const searchField = () =>
  screen.getByRole<HTMLInputElement>('combobox', { name: 'Search enemies' })
const options = () => screen.queryAllByRole('option')
const group = (name: RegExp) => screen.getByRole('group', { name })
const optionsOf = (name: RegExp) =>
  within(group(name))
    .queryAllByRole('option')
    .map(({ textContent }) => textContent!)
const optionIn = (name: RegExp, option: RegExp) =>
  within(group(name)).getByRole('option', { name: option })
const missing = () => screen.queryByText(/^Could not load the current enemies/)

async function openPicker() {
  fireEvent.click(
    screen.getByRole('button', { name: /^(Choose|Change) enemy$/ })
  )
  // The first picker imports the table.
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  await screen.findByRole('group', { name: 'Bosses' })
  await waitFor(() =>
    expect(screen.queryByText('Loading the current enemies…')).toBeNull()
  )
}
async function closePicker() {
  fireEvent.keyDown(searchField(), { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}
async function open(changed?: Record<string, unknown>) {
  const fetch = stubHost(changed)
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  await openPicker()
  return { database, fetch }
}

it('lists the current enemies first, with their mode, dates, fight and level', async () => {
  const fetch = stubHost()
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  expect(fetch).not.toHaveBeenCalled()

  await openPicker()
  expect(
    screen
      .getAllByRole('group')
      .filter((group) => group.closest('[role="listbox"]'))
      .map((group) =>
        document
          .getElementById(group.getAttribute('aria-labelledby')!)!
          .textContent!.replace(/\s/g, ' ')
      )
  ).toEqual([
    'Deadly Assault · Dec 18, 2026 – Jan 1, 2027',
    'Shiyu Defense · Dec 11 – 25, 2026',
    'Bosses',
    'Other enemies',
  ])
  const [first] = optionsOf(/^Deadly Assault/)
  expect(first).toContain(thrall)
  expect(first).toContain(`${thrall} · Lv. 70`)
  expect(first).toContain('Stun DMG Multiplier 200%')
  expect(missing()).toBeNull()

  // Nothing about the player.
  expect(fetch.mock.calls.map(([url]) => url).sort()).toEqual([
    `${host}manifest.json`,
    `${host}zzz/3.4/boss.json`,
    `${host}zzz/3.4/en/boss/690521.json`,
    `${host}zzz/3.4/en/shiyu/62063.json`,
    `${host}zzz/3.4/shiyu.json`,
  ])
  for (const [, init] of fetch.mock.calls) {
    expect(init).toMatchObject({
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    })
    expect(init).not.toHaveProperty('headers')
    expect(init).not.toHaveProperty('body')
  }

  // Another Agent of the same squad may pick right after.
  await closePicker()
  await openPicker()
  expect(optionsOf(/^Deadly Assault/)).toHaveLength(2)
  expect(fetch).toHaveBeenCalledTimes(5)
}, 20000)

it('shows the next period once it began, in the same tab', async () => {
  const { fetch } = await open()
  expect(optionsOf(/^Deadly Assault/)[0]).toContain(thrall)
  await closePicker()
  vi.setSystemTime(new Date(2027, 0, 1, 4))
  const before = fetch.mock.calls.length
  await openPicker()
  expect(fetch.mock.calls.length).toBeGreaterThan(before)
  const bosses = optionsOf(/^Deadly Assault · Jan 1/)
  expect(bosses).toHaveLength(1)
  expect(bosses[0]).toContain('Kusarikku')
  // The stubbed list of Shiyu Defense ends before that.
  expect(screen.queryByRole('group', { name: /^Shiyu Defense/ })).toBeNull()
  expect(missing()!.textContent).toContain('Shiyu Defense')
}, 20000)

it('picks the example boss with the same values as from the full list', async () => {
  const { database } = await open()
  fireEvent.click(optionIn(/^Deadly Assault/, new RegExp(thrall)))
  const { enemyPreset, ...current } = saved(database)
  expect(enemyPreset).toEqual({ monsterId: 30042, variantId: 31353 })
  expect(current).toMatchObject({ enemyDef: 953, enemyStunMultiplier: 200 })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.getByText(thrall)).toBeTruthy()

  await openPicker()
  fireEvent.click(optionIn(/^Bosses/, new RegExp(thrall)))
  const { enemyPreset: _, ...full } = saved(database)
  expect(full).toEqual(current)
}, 20000)

it('shows the hardest Shiyu Defense fights, and the others on request or by search', async () => {
  // HakushinData c89ce79 monster/20007.json: "Heavy Striker", variant 11454,
  // has 639 DEF at level 50 and 858 from level 60.
  const { database } = await open()
  const shiyu = /^Shiyu Defense/
  // Both rooms have Tepes at the same level.
  expect(optionsOf(shiyu)).toEqual([
    expect.stringMatching(/^Metamorphosed - Tepes · Lv\. 70Room 1, Room 2/),
    expect.stringMatching(/^Wicked Wraith · Lv\. 70Room 2/),
    'Show 5 more from lower levels',
  ])
  fireEvent.change(searchField(), { target: { value: 'heavy striker' } })
  await waitFor(() => expect(optionsOf(shiyu)).toHaveLength(1))
  expect(optionsOf(shiyu)[0]).toMatch(
    /^Heavy Striker · Lv\. 50Critical Node: First FrontierDEF 639/
  )
  fireEvent.change(searchField(), { target: { value: '' } })
  await waitFor(() => expect(optionsOf(shiyu)).toHaveLength(3))

  // With the keyboard: past the two enemies of Deadly Assault.
  for (let i = 0; i < 4; i++)
    fireEvent.keyDown(searchField(), { key: 'ArrowDown' })
  fireEvent.keyDown(searchField(), { key: 'Enter' })
  expect(optionsOf(shiyu)).toHaveLength(7)
  expect(optionsOf(shiyu)[2]).toMatch(
    /^Miasmic Trooper - Shieldguard · Lv\. 60Critical Node: Third Frontier/
  )
  expect(searchField().getAttribute('aria-activedescendant')).toBe(
    optionIn(shiyu, /^Miasmic Trooper/).id
  )

  fireEvent.click(optionIn(shiyu, /^Heavy Striker/))
  expect(saved(database)).toMatchObject({
    enemyPreset: { monsterId: 20007, variantId: 11454, level: 50 },
    enemyDef: 639,
  })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.queryByText(/changed since you picked it/)).toBeNull()

  // It comes back as a recent pick, also where the table alone has no level.
  await openPicker()
  const [recent] = optionsOf(/^Recent picks$/)
  expect(recent).toMatch(/^Heavy Striker · Lv\. 50DEF 639/)
  fireEvent.click(optionIn(/^Bosses$/, new RegExp(thrall)))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(saved(database).enemyDef).toBe(953)
  await openPicker()
  fireEvent.click(optionIn(/^Recent picks$/, /^Heavy Striker/))
  expect(saved(database)).toMatchObject({
    enemyPreset: { monsterId: 20007, variantId: 11454, level: 50 },
    enemyDef: 639,
  })
}, 20000)

const endless = () =>
  new Response(
    new ReadableStream({
      pull: (controller) =>
        controller.enqueue(new Uint8Array(100_000).fill(32)),
    })
  )
it.each<[string, Record<string, unknown>, RegExp]>([
  [
    'the host can’t be reached',
    { 'manifest.json': undefined },
    /Deadly Assault, Shiyu Defense/,
  ],
  [
    'the manifest is malformed',
    { 'manifest.json': { zzz: { live: 'x/../../y' } } },
    /Deadly Assault, Shiyu Defense/,
  ],
  [
    'an answer is too large',
    { 'zzz/3.4/en/boss/690521.json': endless() },
    /of Deadly Assault\./,
  ],
  [
    'an answer has another shape',
    { 'zzz/3.4/en/shiyu/62063.json': { zone: [{ layer_room: 7 }] } },
    /of Shiyu Defense\./,
  ],
])(
  'keeps the full list and says what is missing if %s',
  async (_, changed, note) => {
    const { database } = await open(changed)
    expect(missing()!.textContent).toMatch(note)
    for (const mode of ['Deadly Assault', 'Shiyu Defense'])
      expect(!!screen.queryByRole('group', { name: new RegExp(mode) })).toBe(
        !missing()!.textContent!.includes(mode)
      )
    fireEvent.click(optionIn(/^Bosses/, new RegExp(thrall)))
    expect(saved(database).enemyStunMultiplier).toBe(200)
  },
  20000
)

it('keeps the full list while the host is slow, and stops waiting when the picker closes', async () => {
  const signals: AbortSignal[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((_: string, { signal }: RequestInit) => {
      signals.push(signal!)
      return new Promise(() => {})
    })
  )
  const { database } = setupAnby({})
  await renderOptimize(database, false)
  fireEvent.click(screen.getByRole('button', { name: 'Choose enemy' }))
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  await screen.findByRole('group', { name: 'Bosses' })
  expect(screen.getByText('Loading the current enemies…')).toBeTruthy()
  expect(missing()).toBeNull()
  expect(signals.map(({ aborted }) => aborted)).toEqual([false])
  fireEvent.click(optionIn(/^Bosses/, new RegExp(thrall)))
  expect(saved(database).enemyStunMultiplier).toBe(200)
  await waitFor(() => expect(signals[0].aborted).toBe(true))
}, 20000)

it('names an enemy that the table doesn’t know, but can’t pick it', async () => {
  const name = 'Boss of <b onclick="alert(1)">3.5</b>'
  const { database } = await open(
    withFights({
      1: {
        name: 'Room 1',
        monster_level: 70,
        layer_room: monsters({
          39999: [49999, name],
          32001: [30056, 'Metamorphosed - Tepes'],
        }),
      },
    })
  )
  const before = saved(database)
  const shiyu = /^Shiyu Defense/
  const unknown = optionIn(shiyu, /^Boss of 3\.5/)
  expect(unknown.textContent).toContain('Lv. 70Room 1')
  expect(unknown.textContent).toContain('come with an update')
  expect(unknown.getAttribute('aria-disabled')).toBe('true')
  fireEvent.click(unknown)
  expect(saved(database)).toEqual(before)

  fireEvent.change(searchField(), { target: { value: 'boss of' } })
  await waitFor(() => expect(options()).toHaveLength(1))
  expect(screen.queryByText('No enemy has this name.')).toBeNull()
  fireEvent.keyDown(searchField(), { key: 'Enter' })
  expect(saved(database)).toEqual(before)
  expect(screen.getByRole('dialog')).toBeTruthy()
}, 20000)

it('shows the extra buffs as plain text and says that they aren’t calculated', async () => {
  await open()
  const button = screen.getByRole('button', { name: 'Extra buffs' })
  expect(button.getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByText('Pierce')).toBeNull()
  fireEvent.click(button)
  expect(button.getAttribute('aria-expanded')).toBe('true')
  const buffs = within(screen.getByRole('region', { name: 'Extra buffs' }))
  expect(buffs.getByText(/aren’t calculated/)).toBeTruthy()
  expect(buffs.getByRole('heading', { name: 'Deadly Assault' })).toBeTruthy()
  // Both fights have it.
  expect(buffs.getAllByText('Pierce')).toHaveLength(1)
  expect(
    buffs.getByText(
      '· Armorer specialty Agents gain 20% Fire DMG and 20% Sharp DMG.'
    )
  ).toBeTruthy()
  expect(
    buffs.getByText('· Suitable for Agents with Stun specialty.')
  ).toBeTruthy()
  // The fight that this one belongs to.
  expect(buffs.getByText(thrall)).toBeTruthy()
  expect(buffs.queryByText(/_Title/)).toBeNull()
  // This stub has no buffs for it.
  expect(buffs.queryByRole('heading', { name: 'Shiyu Defense' })).toBeNull()
}, 20000)
