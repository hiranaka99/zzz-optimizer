// The enemies of the endgame modes change every two weeks, but the app only
// with a release. So the browser reads the current ones from the host that the
// data import uses. Requests hold nothing about the player, and nothing in an
// answer is trusted.

const host = 'https://static.nanoka.cc'
/** For all requests together. */
const timeout = 10_000
/** The largest answer had 46 KB in December 2026. */
const maxBytes = 256 * 1024

export const endgameModes = ['deadlyAssault', 'shiyuDefense'] as const
export type EndgameMode = (typeof endgameModes)[number]

/** An enemy as the host names it. The app's table may not know its IDs. */
export type FightEnemy = { monsterId: number; variantId: number; name: string }
export type Fight = {
  name: string
  level: number
  enemies: FightEnemy[]
}
/** Plain text, without the game's markup. */
export type FightBuff = {
  /** Empty for a buff that has none. */
  title: string
  text: string
  /** The names of the fights with it. Empty if every fight has it. */
  fights: string[]
}
/** From `begin` to `end`, both included to the second. */
export type Period = {
  begin: Date
  end: Date
  fights: Fight[]
  buffs: FightBuff[]
}

/** Whether the period includes this time. */
export const isCurrent = ({ begin, end }: Pick<Period, 'begin' | 'end'>) => {
  const now = Date.now()
  return +begin <= now && now < +end + 1000
}

const paths = { deadlyAssault: 'boss', shiyuDefense: 'shiyu' } as const

/**
 * Requests the current period of each mode. A mode's promise rejects if it has
 * none, or if the host can't be reached, is too slow or sends something else.
 */
export function fetchCurrentPeriods(): {
  periods: Record<EndgameMode, Promise<Period>>
  cancel: () => void
} {
  const controller = new AbortController()
  const { signal } = controller
  const timer = setTimeout(() => controller.abort(), timeout)
  const version = getLiveVersion(signal)
  const periods = {
    deadlyAssault: getPeriod(version, 'deadlyAssault', signal),
    shiyuDefense: getPeriod(version, 'shiyuDefense', signal),
  }
  Promise.allSettled(Object.values(periods)).then(() => clearTimeout(timer))
  return {
    periods,
    cancel: () => {
      clearTimeout(timer)
      controller.abort()
    },
  }
}

/** The addresses contain the game version. Other versions here are betas. */
async function getLiveVersion(signal: AbortSignal) {
  const { zzz } = record(await getJson('manifest', signal))
  const { live } = record(zzz)
  // It becomes a part of the next addresses.
  if (typeof live !== 'string' || !/^\d{1,3}(\.\d{1,3}){1,2}$/.test(live))
    throw new Error('Unexpected version')
  return live
}

async function getPeriod(
  version: Promise<string>,
  mode: EndgameMode,
  signal: AbortSignal
): Promise<Period> {
  const base = `zzz/${await version}`
  const path = paths[mode]
  const list = record(await getJson(`${base}/${path}`, signal))
  const [current] = Object.entries(list)
    .flatMap(([id, entry]) => {
      const { begin, end } = isRecord(entry) ? entry : {}
      const dates = { begin: localTime(begin), end: localTime(end) }
      // Some nodes have no dates, since they never change.
      return dates.begin && dates.end
        ? { id, begin: dates.begin, end: dates.end }
        : []
    })
    .filter(isCurrent)
    // Periods may overlap. The latest one replaces what was there before.
    .sort((a, b) => +b.begin - +a.begin)
  if (!current) throw new Error('No current period')
  const { id, begin, end } = current
  if (!/^\d{1,10}$/.test(id)) throw new Error('Unexpected period')
  const detail = record(await getJson(`${base}/en/${path}/${id}`, signal))
  return { begin, end, ...parseFights(detail) }
}

/** The lists name no time zone, so the dates are the player's local time. */
function localTime(value: unknown) {
  const match =
    typeof value === 'string' &&
    /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d)$/.exec(value)
  if (!match) return undefined
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number)
  const date = new Date(year, month - 1, day, hour, minute, second)
  // 31 November would become 1 December.
  return date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : undefined
}

function parseFights({ modes, zone }: Record<string, unknown>) {
  // Deadly Assault has several modes with fights of their own.
  const zones = (modes === undefined ? [zone] : values(modes).map(zoneOf))
    .flatMap(values)
    .map(record)
    .map((zone) => ({ zone, enemies: enemiesOf(zone) }))
    // The last frontier of Shiyu Defense only groups the rooms that follow it.
    .filter(
      ({ zone, enemies }) =>
        enemies.length || !optionalValues(zone['child']).length
    )
  if (!zones.length) throw new Error('No fights')

  const fights = zones.map(({ zone, enemies }) => {
    const { name, monster_level: level } = zone
    if (!enemies.length) throw new Error('No enemies')
    if (!isInteger(level) || level > 200) throw new Error('Unexpected level')
    return { name: plainText(name), level, enemies }
  })
  const buffs = new Map<string, FightBuff>()
  zones.forEach(({ zone: { layer_buff, selectable_buff } }, i) => {
    // Without a buff the enemies are still right, so this skips what is odd.
    for (const buff of [layer_buff, selectable_buff].flatMap(optionalValues)) {
      const { title, desc } = isRecord(buff) ? buff : {}
      const text = plainText(desc)
      if (!text) continue
      const shownTitle = plainText(title).replace(/^\d+_\w+$/, '')
      const key = `${shownTitle}\n${text}`
      const known = buffs.get(key) ?? { title: shownTitle, text, fights: [] }
      buffs.set(key, known)
      if (!known.fights.includes(fights[i].name))
        known.fights.push(fights[i].name)
    }
  })
  const names = new Set(fights.map(({ name }) => name))
  return {
    fights,
    buffs: [...buffs.values()].map((buff) => ({
      ...buff,
      fights: buff.fights.length === names.size ? [] : buff.fights,
    })),
  }
}

const zoneOf = (mode: unknown) => record(mode)['zone']

function enemiesOf({ layer_room }: Record<string, unknown>): FightEnemy[] {
  return values(layer_room)
    .flatMap((room) => Object.entries(record(record(room)['monster_list'])))
    .map(([variantId, monster]) => {
      const { id, name } = record(monster)
      const text = plainText(name)
      if (!/^\d{1,10}$/.test(variantId) || !isInteger(id) || !text)
        throw new Error('Unexpected enemy')
      return { monsterId: id, variantId: Number(variantId), name: text }
    })
}

/**
 * Without the game's tags for colours, icons and terms. The result is only
 * text: anything left of a tag must not run, so never use it as HTML.
 */
function plainText(value: unknown) {
  if (typeof value !== 'string') return ''
  return (
    value
      // The name of the term is missing in the answer.
      .replace(/<Term:\d+><\/Term>/g, '[…]')
      .replace(/<\/?[a-z][^<>]*>/gi, '')
      .replace(/[^\S\n]+/g, ' ')
      .trim()
  )
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null
const isInteger = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) > 0

function record(value: unknown) {
  if (!isRecord(value)) throw new Error('Unexpected answer')
  return value
}
const values = (value: unknown) => Object.values(record(value))
const optionalValues = (value: unknown) =>
  isRecord(value) ? Object.values(value) : []

async function getJson(path: string, signal: AbortSignal): Promise<unknown> {
  const { ok, body } = await fetch(`${host}/${path}.json`, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    signal,
  })
  if (!ok || !body) throw new Error('No answer')
  const reader = body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0
  let text = ''
  // Count what arrives. The length that the host claims may be wrong.
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > maxBytes) {
      reader.cancel().catch(() => {})
      throw new Error('The answer is too large')
    }
    text += decoder.decode(value, { stream: true })
  }
  return JSON.parse(text + decoder.decode())
}
