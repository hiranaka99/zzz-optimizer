import { z } from 'zod'

/** The version of the `accountData` block that this app reads and writes. */
const version = 1

// IDs, types and ranks are the game's own, as ZZZ-Fetcher reports them. They
// aren't checked against the catalog, so new game content is kept too. Times
// are in Unix seconds.
const count = z.int().nonnegative()
const time = z.int()

const pull = z.object({
  id: z.string().regex(/^[0-9]+$/),
  channelType: count,
  itemId: count,
  rank: count,
  time,
})
const readChannel = z.object({
  type: count,
  /** When its pulls were last read without a gap. */
  readAt: time,
})
const pullHistorySchema = z.object({
  // The pulls are worth keeping without it.
  channels: z.array(readChannel).catch([]),
  pulls: z.array(pull),
})

const partSchemas = {
  gameVersion: z.string(),
  /** When the game last sent any of this. */
  updatedAt: time,
  interKnotLevel: count,
  items: z.array(z.object({ id: count, count, recoveredAt: time.optional() })),
  bangboo: z.array(
    z.object({
      id: count,
      level: count,
      promotion: count,
      rank: count,
      skills: z.array(z.object({ type: count, level: count })),
      obtainedAt: time.optional(),
    })
  ),
  channels: z.array(
    z.object({
      id: count,
      type: count,
      scheduleId: count,
      startsAt: time.optional(),
      endsAt: time.optional(),
      cost: z.array(z.object({ itemId: count, count })),
      featuredS: z.array(count),
      featuredA: z.array(count),
      /** Pulls left until an S-Rank or an A-Rank is guaranteed. */
      pullsUntilS: count,
      pullsUntilA: count,
      selectedBangboo: count.optional(),
    })
  ),
  agents: z.array(z.object({ id: count, obtainedAt: time })),
}

/** What the game says about an account besides its gear and Agents. */
export type AccountData = {
  -readonly [K in keyof typeof partSchemas]?: z.infer<(typeof partSchemas)[K]>
}
export type Pull = z.infer<typeof pull>
export type PullHistory = z.infer<typeof pullHistorySchema>
/** The `accountData` block of a file or a Live Import message. */
export type AccountDataBlock = AccountData & { pullHistory?: PullHistory }

/**
 * The parts that can be read. A damaged one doesn't cost the others, and one
 * that is left out is unknown, not empty.
 */
export function parseAccountParts(raw: unknown): AccountData {
  const data: Record<string, unknown> = {}
  if (raw && typeof raw === 'object')
    for (const [key, schema] of Object.entries(partSchemas)) {
      const part = schema.safeParse(raw[key as keyof typeof raw]).data
      if (part !== undefined) data[key] = part
    }
  return data
}

export function parseAccountData(raw: unknown): AccountDataBlock | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  if (!('version' in raw) || raw.version !== version) return undefined
  const data: AccountDataBlock = parseAccountParts(raw)
  const pullHistory =
    'pullHistory' in raw && pullHistorySchema.safeParse(raw.pullHistory).data
  if (pullHistory) data.pullHistory = pullHistory
  return Object.keys(data).length ? data : undefined
}

export function writeAccountData(data: AccountDataBlock) {
  return { version, ...data }
}

// A history can have thousands of pulls, and browsers limit how much a site
// can store. Rows take about half the room of the objects.
export type StoredPullHistory = {
  channels: PullHistory['channels']
  pulls: string[]
}
export function encodePulls({
  channels,
  pulls,
}: PullHistory): StoredPullHistory {
  return {
    channels,
    pulls: pulls.map(({ id, channelType, itemId, rank, time }) =>
      [id, channelType, itemId, rank, time].join()
    ),
  }
}
export function decodePulls({
  channels,
  pulls,
}: StoredPullHistory): PullHistory {
  return {
    channels,
    pulls: pulls.map((row) => {
      const [id, ...numbers] = row.split(',')
      const [channelType, itemId, rank, time] = numbers.map(Number)
      return { id, channelType, itemId, rank, time }
    }),
  }
}
export function parseStoredPulls(raw: unknown): StoredPullHistory | undefined {
  const stored = z
    .object({ channels: z.array(readChannel), pulls: z.array(z.string()) })
    .safeParse(raw).data
  return (
    stored && {
      channels: stored.channels,
      pulls: stored.pulls.filter((row) => /^\d+(,\d+){4}$/.test(row)),
    }
  )
}

/**
 * Whether both came from the same game account. Files have no UID, but no two
 * accounts got the same Agents at the same times or made the same pull.
 * Undefined if they have nothing to compare.
 */
function isSameAccount(a: AccountDataBlock, b: AccountDataBlock) {
  const pulls = new Set(a.pullHistory?.pulls.map(({ id }) => id))
  if (b.pullHistory?.pulls.some(({ id }) => pulls.has(id))) return true
  if (!a.agents?.length || !b.agents?.length) return undefined
  const obtained = new Map(a.agents.map((a) => [a.id, a.obtainedAt]))
  const shared = b.agents.filter(({ id }) => obtained.has(id))
  return (
    !!shared.length &&
    shared.every(({ id, obtainedAt }) => obtained.get(id) === obtainedAt)
  )
}

/** Newest first within each channel. IDs are too large for numbers. */
function comparePulls(a: Pull, b: Pull) {
  if (a.channelType !== b.channelType) return a.channelType - b.channelType
  if (a.id.length !== b.id.length) return b.id.length - a.id.length
  return a.id < b.id ? 1 : -1
}

function mergePulls(older: PullHistory, newer: PullHistory): PullHistory {
  const readAt = new Map(older.channels.map((c) => [c.type, c.readAt]))
  for (const { type, readAt: at } of newer.channels)
    readAt.set(type, Math.max(at, readAt.get(type) ?? at))
  const pulls = new Map(
    [...older.pulls, ...newer.pulls].map((pull) => [pull.id, pull])
  )
  return {
    channels: [...readAt]
      .map(([type, readAt]) => ({ type, readAt }))
      .sort((a, b) => a.type - b.type),
    pulls: [...pulls.values()].sort(comparePulls),
  }
}

/**
 * Takes the newer version of each part, and every pull of both: HoYoverse only
 * lists the last months, so the stored ones can't be read again. Data of
 * another account is replaced instead.
 */
export function mergeAccountData(
  stored: AccountDataBlock,
  received: AccountDataBlock
): { data: AccountDataBlock; otherAccount: boolean } {
  const otherAccount = isSameAccount(stored, received) === false
  const base = otherAccount ? {} : stored
  const isNewer = (received.updatedAt ?? 0) >= (base.updatedAt ?? 0)
  const [older, newer] = isNewer ? [base, received] : [received, base]
  const none: PullHistory = { channels: [], pulls: [] }
  const data = { ...older, ...newer }
  if (received.pullHistory)
    data.pullHistory = mergePulls(
      older.pullHistory ?? none,
      newer.pullHistory ?? none
    )
  return { data, otherAccount }
}
