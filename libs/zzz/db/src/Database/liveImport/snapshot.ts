import { deepFreeze } from '@genshin-optimizer/common/util'
import {
  allCharacterKeys,
  allDiscSetKeys,
  allLocationKeys,
  allWengineKeys,
  type CharacterKey,
  type DiscSetKey,
  type LocationKey,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { z } from 'zod'
import {
  agentId,
  discId,
  type LiveSnapshot,
  liveAgent,
  liveDisc,
  liveSnapshot,
  liveWengine,
  uniqueEquipment,
  wengineId,
} from '../../lib/liveImport/schema'

// Fetcher can know catalog entries that this version cannot yet import.
// Keep the shared wire checks, then resolve keys against the local catalog.
type Rows = Pick<LiveSnapshot, 'agents' | 'discs' | 'wengines'>
export type Inventory = Omit<LiveSnapshot, keyof Rows> & {
  agents: (Rows['agents'][number] & { key: CharacterKey })[]
  discs: (Rows['discs'][number] & {
    setKey: DiscSetKey
    location: LocationKey
  })[]
  wengines: (Rows['wengines'][number] & {
    key: WengineKey
    location: LocationKey
  })[]
}
const locations = new Set<string>(allLocationKeys)
const agents = new Set<string>(allCharacterKeys)
const sets = new Set<string>(allDiscSetKeys)
const engines = new Set<string>(allWengineKeys)
function known({ agents: rows, discs, wengines }: Rows) {
  return (
    rows.every(
      ({ key, specialty }) =>
        agents.has(key) &&
        getCharacterMeta(key as CharacterKey)?.specialty === specialty
    ) &&
    discs.every(
      ({ location, setKey }) => locations.has(location) && sets.has(setKey)
    ) &&
    wengines.every(
      ({ location, key }) => locations.has(location) && engines.has(key)
    )
  )
}

// The parser owns these rows. Keep the recursive mutation guard in development
// without walking every scalar again on production socket frames.
function publish(snapshot: LiveSnapshot) {
  validated.set(snapshot, known(snapshot))
  return process.env['NODE_ENV'] === 'production'
    ? Object.freeze(snapshot)
    : deepFreeze(snapshot)
}
const validated = new WeakMap<object, boolean>()
export const validatedSnapshot = liveSnapshot.transform(publish)
export function inventory(input: unknown) {
  const snapshot =
    input && typeof input === 'object' && validated.has(input)
      ? input
      : validatedSnapshot.safeParse(input).data
  return snapshot && validated.get(snapshot)
    ? (snapshot as Inventory)
    : undefined
}

const { protocolVersion, runId, captureSession, seq, account } =
  liveSnapshot.shape

function section<T extends z.ZodType<{ id: string }>>(
  item: T,
  id: z.ZodString
) {
  return z
    .strictObject({
      upsert: z.array(item).optional(),
      remove: z.array(id).optional(),
    })
    .refine(
      ({ upsert = [], remove = [] }) =>
        new Set([...upsert.map((i) => i.id), ...remove]).size ===
        upsert.length + remove.length
    )
    .optional()
}
const delta = z
  .strictObject({
    protocolVersion,
    runId,
    captureSession,
    seq,
    account,
    type: z.literal('delta'),
    baseSeq: seq,
    discs: section(liveDisc, discId),
    wengines: section(liveWengine, wengineId),
    agents: section(liveAgent, agentId),
  })
  .refine(
    (d) =>
      d.seq === d.baseSeq + 1 &&
      [d.discs, d.wengines, d.agents].some(
        (s) => s?.upsert?.length || s?.remove?.length
      ) &&
      uniqueEquipment({
        discs: d.discs?.upsert ?? [],
        wengines: d.wengines?.upsert ?? [],
      })
  )
export type LiveDelta = z.infer<typeof delta>
export function deltaRows(changes: LiveDelta) {
  const rows = {
    agents: changes.agents?.upsert ?? [],
    discs: changes.discs?.upsert ?? [],
    wengines: changes.wengines?.upsert ?? [],
  }
  return parsedDeltas.has(changes) && known(rows)
    ? (rows as Pick<Inventory, keyof Rows>)
    : undefined
}
const parsedDeltas = new WeakSet<LiveDelta>()
export const validatedDelta = delta.transform((changes) => {
  parsedDeltas.add(changes)
  return deepFreeze(changes, 6)
})

// One index per socket capture. Keep Map insertion order for catch-up and
// manual review, without rebuilding full arrays on the linked hot path.
export function trackInventory(initial: LiveSnapshot) {
  let seq = initial.seq
  const receivedAt = new Map<string, number>()
  const equipped = new Map<string, Set<string>>()
  type Gear = Rows['discs'][number] | Rows['wengines'][number]
  function equip(item: Gear) {
    if (!item.location) return true
    let slots = equipped.get(item.location)
    if (!slots) equipped.set(item.location, (slots = new Set()))
    const slot = 'slotKey' in item ? item.slotKey : 'wengine'
    if (slots.has(slot)) return false
    slots.add(slot)
    return true
  }
  function index<T extends Rows[keyof Rows][number]>(items: T[]) {
    const byId = new Map<string, T>()
    for (const item of items) {
      byId.set(item.id, item)
      receivedAt.set(item.id, seq)
      if ('location' in item) equip(item)
    }
    return byId
  }
  const agents = index(initial.agents)
  const discs = index(initial.discs)
  const wengines = index(initial.wengines)

  // A failed validation retires the whole socket. Detach all moves before
  // checking destinations so a swap in either order is one valid operation.
  function advance(changes: LiveDelta) {
    if (
      !validated.has(initial) ||
      !parsedDeltas.has(changes) ||
      changes.baseSeq !== seq ||
      changes.runId !== initial.runId ||
      changes.captureSession !== initial.captureSession ||
      changes.account.id !== initial.account.id
    )
      return false
    seq = changes.seq
    function update<T extends Rows[keyof Rows][number]>(
      items: Map<string, T>,
      section?: { upsert?: T[] | undefined; remove?: string[] | undefined }
    ) {
      function detach(id: string) {
        const old = items.get(id)
        if (old && 'location' in old && old.location)
          equipped
            .get(old.location)
            ?.delete('slotKey' in old ? old.slotKey : 'wengine')
      }
      for (const id of section?.remove ?? []) {
        detach(id)
        items.delete(id)
        receivedAt.delete(id)
      }
      for (const item of section?.upsert ?? []) {
        detach(item.id)
        items.set(item.id, item)
        receivedAt.set(item.id, seq)
      }
    }
    update(agents, changes.agents)
    update(discs, changes.discs)
    update(wengines, changes.wengines)
    for (const id of changes.agents?.remove ?? [])
      if (equipped.get(id)?.size) return false
    for (const items of [changes.discs?.upsert, changes.wengines?.upsert])
      for (const item of items ?? [])
        if (item.location && (!agents.has(item.location) || !equip(item)))
          return false
    return true
  }
  function current() {
    const snapshot = {
      ...initial,
      seq,
      agents: Array.from(agents.values()),
      discs: Array.from(discs.values()),
      wengines: Array.from(wengines.values()),
    }
    return { snapshot: publish(snapshot), receivedAt: new Map(receivedAt) }
  }
  return {
    advance,
    current,
    get seq() {
      return seq
    },
  }
}
