import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fetchCurrentPeriods } from './currentPeriods'

const host = 'https://static.nanoka.cc'

// The shapes of the real answers, seen on 24 December 2026, with less in them.
const period = (begin: string, end: string) => ({ begin, end, en: 'Trial' })
const zone = (
  monsters: Record<string, unknown>,
  buffs: Record<string, unknown> = {},
  rest: object = {}
) => ({
  name: 'A fight',
  monster_level: 70,
  layer_buff: buffs,
  layer_room: { 1: { monster_list: monsters } },
  ...rest,
})
const thrall = { 31353: { id: 30042, name: 'Ye Shiyuan the Thrall' } }
const striker = { 11454: { id: 20007, name: 'Heavy Striker' } }
const answers = (): Record<string, unknown> => ({
  'manifest.json': { zzz: { latest: '3.5.3+21449960', live: '3.4' } },
  'zzz/3.4/boss.json': {
    690511: period('2026-12-02 04:00:00', '2026-12-18 03:59:59'),
    690521: period('2026-12-18 04:00:00', '2027-01-01 03:59:59'),
    690531: period('2027-01-01 04:00:00', '2027-01-15 03:59:59'),
  },
  'zzz/3.4/shiyu.json': {
    61001: { en: 'Stable Node' },
    62063: period('2026-12-11 04:00:00', '2026-12-25 03:59:59'),
  },
  'zzz/3.4/en/boss/690511.json': { modes: [{ zone: { 1: zone(striker) } }] },
  'zzz/3.4/en/boss/690521.json': { modes: [{ zone: { 1: zone(thrall) } }] },
  'zzz/3.4/en/boss/690531.json': { modes: [{ zone: { 1: zone(striker) } }] },
  'zzz/3.4/en/shiyu/62063.json': { zone: { 1: zone(striker) } },
})

const answerWith = (files: Record<string, unknown>) => {
  const fetch = vi.fn(async (url: string, _init?: RequestInit) => {
    const file = files[url.slice(host.length + 1)]
    if (file === undefined) return new Response('', { status: 404 })
    return file instanceof Response ? file : Response.json(file)
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}
const deadlyAssault = () => fetchCurrentPeriods().periods.deadlyAssault
const shiyuDefense = () => fetchCurrentPeriods().periods.shiyuDefense
/** The other mode isn't awaited in every test. */
const settle = async () => {
  const { periods } = fetchCurrentPeriods()
  const results = await Promise.allSettled([
    periods.deadlyAssault,
    periods.shiyuDefense,
  ])
  return results.map(({ status }) => status)
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 24, 12) })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('reads the live version and the current period, and sends nothing else', async () => {
  const fetch = answerWith(answers())
  expect(await settle()).toEqual(['fulfilled', 'fulfilled'])
  expect(fetch.mock.calls.map(([url]) => url).sort()).toEqual([
    `${host}/manifest.json`,
    `${host}/zzz/3.4/boss.json`,
    `${host}/zzz/3.4/en/boss/690521.json`,
    `${host}/zzz/3.4/en/shiyu/62063.json`,
    `${host}/zzz/3.4/shiyu.json`,
  ])
  for (const [, init] of fetch.mock.calls)
    expect(init).toEqual({
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      signal: expect.any(AbortSignal),
    })
})

it.each([
  [new Date(2026, 11, 18, 3, 59, 59, 999), 20007],
  [new Date(2026, 11, 18, 4), 30042],
  [new Date(2027, 0, 1, 3, 59, 59, 999), 30042],
  [new Date(2027, 0, 1, 4), 20007],
])('reads the dates as local time, both ends included: %s', async (now, id) => {
  vi.setSystemTime(now)
  answerWith(answers())
  const { begin, end, fights } = await deadlyAssault()
  expect(fights[0].enemies[0].monsterId).toBe(id)
  expect(+begin).toBeLessThanOrEqual(+now)
  expect(+end + 999).toBeGreaterThanOrEqual(+now)
})

it('gives nothing for a mode without a current period', async () => {
  vi.setSystemTime(new Date(2026, 11, 26))
  answerWith(answers())
  expect(await settle()).toEqual(['fulfilled', 'rejected'])
})

it('lists each fight with its level and enemies', async () => {
  answerWith({
    ...answers(),
    'zzz/3.4/en/shiyu/62063.json': {
      zone: {
        1: zone(striker, {}, { name: 'First Frontier', monster_level: 50 }),
        // It only groups the rooms after it.
        5: { name: '', monster_level: 0, layer_room: {}, child: [51] },
        51: zone({ ...striker, ...thrall }, {}, { name: 'Room 1' }),
      },
    },
  })
  const enemy = (variantId: number, monsterId: number, name: string) => ({
    monsterId,
    variantId,
    name,
  })
  expect((await shiyuDefense()).fights).toEqual([
    {
      name: 'First Frontier',
      level: 50,
      enemies: [enemy(11454, 20007, 'Heavy Striker')],
    },
    {
      name: 'Room 1',
      level: 70,
      enemies: [
        enemy(11454, 20007, 'Heavy Striker'),
        enemy(31353, 30042, 'Ye Shiyuan the Thrall'),
      ],
    },
  ])
})

it('gives the buffs as plain text, each one once, with the fights that have it', async () => {
  const shared = {
    title: 'Pierce',
    desc: '· <color=#FFFFFF>Armorer</color> Agents gain <color=#2BAD00> 20%</color> DMG.\n· <IconMap:Icon_AvatarClass_Stun><Term:2000001>Barrier</Term>',
  }
  answerWith({
    ...answers(),
    'zzz/3.4/en/boss/690521.json': {
      modes: [
        {
          zone: {
            1: zone(
              thrall,
              {
                1: { title: '', desc: '' },
                2: {
                  title: '69014406_Title',
                  desc: 'Countering <Term:2000003></Term> at < 50% HP',
                },
                3: { title: 'Broken', desc: 5 },
                4: null,
              },
              { name: 'One', selectable_buff: { 9: shared } }
            ),
            2: zone(striker, { 9: shared }, { name: 'Two' }),
          },
        },
      ],
    },
  })
  expect((await deadlyAssault()).buffs).toEqual([
    // The name of this term isn't in the answer.
    { title: '', text: 'Countering […] at < 50% HP', fights: ['One'] },
    {
      title: 'Pierce',
      text: '· Armorer Agents gain 20% DMG.\n· Barrier',
      fights: [],
    },
  ])
})

it.each<[string, Record<string, unknown>]>([
  ['no version', { 'manifest.json': { zzz: {} } }],
  [
    'a version that leads elsewhere',
    { 'manifest.json': { zzz: { live: '../3.4' } } },
  ],
  ['a version with a query', { 'manifest.json': { zzz: { live: '3.4?a=1' } } }],
  ['a list instead of a manifest', { 'manifest.json': [] }],
  ['null', { 'manifest.json': null }],
  ['text', { 'manifest.json': new Response('<html>') }],
])('gives nothing for a manifest with %s', async (_, files) => {
  const fetch = answerWith({ ...answers(), ...files })
  expect(await settle()).toEqual(['rejected', 'rejected'])
  expect(fetch).toHaveBeenCalledTimes(1)
})

const now = period('2026-12-18 04:00:00', '2027-01-01 03:59:59')
const detail = 'zzz/3.4/en/boss/690521.json'
const fight = (...args: Parameters<typeof zone>) => ({
  [detail]: { modes: [{ zone: { 1: zone(...args) } }] },
})
it.each<[string, Record<string, unknown>]>([
  ['no list', { 'zzz/3.4/boss.json': undefined }],
  ['an ID that leads elsewhere', { 'zzz/3.4/boss.json': { '../1': now } }],
  [
    'dates of another format',
    {
      'zzz/3.4/boss.json': {
        690521: period('2026-12-18T04:00:00Z', '2027-01-01T03:59:59Z'),
      },
    },
  ],
  [
    'a date that does not exist',
    {
      'zzz/3.4/boss.json': {
        690521: period('2026-11-31 04:00:00', '2026-12-32 03:59:59'),
      },
    },
  ],
  ['no fights', { [detail]: { modes: [] } }],
  ['fights of another shape', { [detail]: { modes: { zone: 'x' } } }],
  ['a fight without enemies', fight({})],
  ['an enemy without an ID', fight({ 31353: { name: 'A' } })],
  ['an enemy with a text as ID', fight({ 31353: { id: '1', name: 'A' } })],
  ['an enemy without a name', fight({ 31353: { id: 1, name: ' ' } })],
  ['a variant that is no number', fight({ a: { id: 1, name: 'A' } })],
  ['an impossible level', fight(thrall, {}, { monster_level: 7.5 })],
  ['a level as text', fight(thrall, {}, { monster_level: '70' })],
  [
    'an answer that is too large',
    fight(thrall, { 1: { title: '', desc: 'x'.repeat(300_000) } }),
  ],
])('gives nothing for %s, but still the other mode', async (_, files) => {
  answerWith({ ...answers(), ...files })
  expect(await settle()).toEqual(['rejected', 'fulfilled'])
})

it('stops reading an endless answer, whatever length it claims', async () => {
  let chunks = 0
  const cancelled = vi.fn()
  answerWith({
    ...answers(),
    [detail]: new Response(
      new ReadableStream({
        pull(controller) {
          chunks++
          controller.enqueue(new Uint8Array(50_000).fill(32))
        },
        cancel: cancelled,
      }),
      { headers: { 'Content-Length': '2' } }
    ),
  })
  expect(await settle()).toEqual(['rejected', 'fulfilled'])
  expect(cancelled).toHaveBeenCalled()
  expect(chunks).toBeLessThan(10)
})

/** Like a real request, it fails once it is aborted. */
const stall = () => {
  const aborted = vi.fn()
  vi.stubGlobal(
    'fetch',
    (_: string, { signal }: RequestInit) =>
      new Promise((_, reject) => {
        signal!.addEventListener('abort', () => {
          aborted()
          reject(signal!.reason)
        })
      })
  )
  return aborted
}

it('gives up on a host that is too slow', async () => {
  const aborted = stall()
  const result = settle()
  await vi.advanceTimersByTimeAsync(5_000)
  expect(aborted).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(5_000)
  expect(aborted).toHaveBeenCalledTimes(1)
  expect(await result).toEqual(['rejected', 'rejected'])
})

it('aborts the request when it is cancelled', async () => {
  const aborted = stall()
  const { periods, cancel } = fetchCurrentPeriods()
  const result = Promise.allSettled(Object.values(periods))
  cancel()
  expect(aborted).toHaveBeenCalledTimes(1)
  expect((await result).every(({ status }) => status === 'rejected')).toBe(true)
  expect(vi.getTimerCount()).toBe(0)
})
